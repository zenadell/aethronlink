"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { AUDIENCES, fill, recipients, type Audience } from "@/lib/outreach";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** A plain, personal-looking email: no banner or template, just text (links stay clickable). */
const plain = (text: string) =>
  `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1d1d1f">${esc(text)
    .split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0a9f5c">$1</a>')}</p>`).join("")}</div>`;

export async function sendOutreach(_: { ok?: string; error?: string } | undefined, fd: FormData): Promise<{ ok?: string; error?: string }> {
  const admin = await requireAdmin();
  const a = String(fd.get("audience")) as Audience;
  if (!(a in AUDIENCES)) return { error: "Pick who to email." };
  const subject = String(fd.get("subject") ?? "").trim().slice(0, 140);
  const body = String(fd.get("body") ?? "").trim().slice(0, 4000);
  if (!subject || !body) return { error: "Write a subject and a message." };
  const picked = new Set(fd.getAll("to").map((v) => String(v).toLowerCase()));
  const list = (await recipients(a)).filter((r) => picked.has(r.email.toLowerCase())).slice(0, 90); // free Resend: 100 a day
  if (!list.length) return { error: "Tick at least one person." };
  const app = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
  const { sendEmail } = await import("@/lib/email");
  let sent = 0, failed = 0;
  for (const r of list) {
    const res = await sendEmail({ to: r.email, subject: fill(subject, r, app), html: plain(fill(body, r, app)), fromName: "Ezinna at Knotfy", replyTo: "hello@knotfy.com" }).catch(() => null);
    if (res && "ok" in res && res.ok) {
      sent++;
      const key = `outreach:${r.email.toLowerCase()}`;
      await db.setting.upsert({ where: { key }, create: { key, value: new Date().toISOString() }, update: { value: new Date().toISOString() } }).catch(() => null);
    } else failed++;
  }
  await audit(admin.id, "outreach.send", a, `${sent} sent, ${failed} failed · "${subject}"`);
  revalidatePath("/admin/outreach");
  return failed ? { error: `${sent} sent, ${failed} didn't go through (see Admin → Logs).` } : { ok: `Sent to ${sent} ${sent === 1 ? "person" : "people"}.` };
}
