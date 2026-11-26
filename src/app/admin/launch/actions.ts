"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { newCode } from "@/lib/launch";

const put = (key: string, value: string) => db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
const refresh = () => { revalidateTag("launch"); revalidatePath("/", "layout"); revalidatePath("/admin/launch"); };

/** Coming soon on/off, the launch time (typed in Lagos time) and the perk line. */
export async function saveLaunch(fd: FormData) {
  const admin = await requireAdmin();
  const on = fd.get("on") === "1";
  const local = String(fd.get("at") ?? "").trim(); // "2026-12-15T18:00"
  let at = "";
  if (local) {
    const d = new Date(`${local}:00+01:00`); // West Africa Time
    if (Number.isNaN(d.getTime())) return { ok: false as const, error: "That date doesn't look right." };
    at = d.toISOString();
  }
  if (on && at && new Date(at).getTime() <= Date.now()) return { ok: false as const, error: "Pick a launch time in the future (or leave it empty for no countdown)." };
  await Promise.all([put("launch:mode", on ? "soon" : "live"), put("launch:at", at), put("launch:perk", String(fd.get("perk") ?? "").trim().slice(0, 160))]);
  await audit(admin.id, on ? "launch.soon" : "launch.live", at || "no date", "");
  refresh();
  return { ok: true as const };
}

/** Let someone in before launch. The access is tied to their email: they must sign up or sign in as that email. */
export async function setTester(email: string, on: boolean) {
  const admin = await requireAdmin();
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return { ok: false as const, error: "Enter a real email address." };
  await db.waitlist.upsert({ where: { email: e }, update: { tester: on, testerAt: on ? new Date() : null }, create: { email: e, code: newCode(), tester: on, testerAt: on ? new Date() : null, source: "tester" } });
  await audit(admin.id, on ? "launch.tester.add" : "launch.tester.remove", e, "");
  if (on) await inviteTester(e).catch(() => {});
  revalidatePath("/admin/launch");
  return { ok: true as const };
}

async function inviteTester(email: string) {
  const { sendEmail } = await import("@/lib/email");
  const { renderEmail } = await import("@/lib/mail/template");
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com";
  await sendEmail({
    to: email,
    subject: "You're invited to try Knotfy before anyone else",
    html: renderEmail({
      preheader: "Private early access, just for you.",
      heading: "You're in early",
      blocks: [
        { type: "p", html: "You've been given private early access to Knotfy before it opens to everyone." },
        { type: "note", html: `This invite only works for <b>${email}</b>. Create your account (or continue with Google) using exactly this email. Please keep it to yourself until launch.` },
      ],
      cta: { label: "Create my account", url: `${app}/signup` },
    }),
  });
}

export async function removeWaitlist(id: string) {
  const admin = await requireAdmin();
  await db.waitlist.delete({ where: { id } }).catch(() => {});
  await audit(admin.id, "launch.waitlist.remove", id, "");
  revalidatePath("/admin/launch");
}

/** Launch day: "We're live" to everyone on the list, 40 at a time (press again for the next batch). */
export async function emailLaunch() {
  const admin = await requireAdmin();
  const { sendEmail } = await import("@/lib/email");
  const { renderEmail } = await import("@/lib/mail/template");
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com";
  const batch = await db.waitlist.findMany({ where: { launchMailAt: null }, orderBy: [{ refs: "desc" }, { createdAt: "asc" }], take: 40 });
  let sent = 0;
  for (const w of batch) {
    const r = await sendEmail({
      to: w.email,
      subject: "Knotfy is open. Your spot is ready",
      html: renderEmail({
        preheader: "You were on the waiting list. Come on in.",
        heading: "We're live",
        blocks: [
          { type: "p", html: "Thank you for waiting. Knotfy is open: one link for your whole business, your profile, products, every social and WhatsApp orders, in one page buyers trust." },
          ...(w.handle ? [{ type: "big" as const, label: "Your reserved name", value: `knotfy.com/${w.handle}` }] : []),
          { type: "note", html: `Sign up with <b>${w.email}</b> to claim ${w.handle ? "your name" : "your spot"}.` },
        ],
        cta: { label: "Open my account", url: `${app}/signup${w.handle ? `?claim=${w.handle}` : ""}` },
      }),
    }).catch(() => ({ ok: false }));
    if (r.ok) { sent++; await db.waitlist.update({ where: { id: w.id }, data: { launchMailAt: new Date() } }); }
  }
  const left = await db.waitlist.count({ where: { launchMailAt: null } });
  await audit(admin.id, "launch.email", `${sent} sent`, "");
  revalidatePath("/admin/launch");
  return { sent, left };
}
