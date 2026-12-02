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
  const everyone = await recipients(a);
  const ticked = everyone.filter((r) => picked.has(r.email.toLowerCase()));
  // "Send me a test": one email to your address, filled in exactly as the first ticked person would get it.
  const test = fd.get("mode") === "test";
  const testTo = String(fd.get("testEmail") ?? "").trim().toLowerCase();
  if (test && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testTo)) return { error: "Type the email address to send the test to." };
  const list = test ? [] : ticked.slice(0, 90); // free Resend: 100 a day
  if (!test && !list.length) return { error: "Tick at least one person." };
  const app = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
  // Example pages: real sellers' preview cards (the same picture WhatsApp shows), each linking to the page.
  const slugs = String(fd.get("showcase") ?? "").split(/[\s,]+/).map((x) => x.toLowerCase().replace(/^.*\//, "").replace(/[^a-z0-9-]/g, "")).filter(Boolean).slice(0, 4);
  await db.setting.upsert({ where: { key: "outreach:showcase" }, create: { key: "outreach:showcase", value: slugs.join(", ") }, update: { value: slugs.join(", ") } }).catch(() => null);
  const shows = slugs.length ? await db.link.findMany({ where: { slug: { in: slugs }, status: "active" }, select: { id: true, slug: true, title: true, updatedAt: true } }) : [];
  const cards = shows.length ? `<div style="margin:8px 0 18px"><p style="margin:0 0 10px;font-size:13px;color:#6b7280">What sellers are making with Knotfy:</p><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>${shows.map((l, i) => `${i && i % 2 === 0 ? "</tr><tr>" : ""}<td style="padding:0 ${i % 2 === 0 ? "8px" : "0"} 14px 0;vertical-align:top;width:50%"><a href="${app}/p/${l.slug}" style="text-decoration:none;color:#1d1d1f"><img src="${app}/api/preview/${l.id}?v=${l.updatedAt.getTime().toString(36)}" width="270" alt="${l.title.replace(/"/g, "")} on Knotfy" style="display:block;width:100%;max-width:270px;height:auto;border-radius:14px;border:1px solid #eee" /><span style="display:block;margin-top:6px;font-size:13px;font-weight:600">${l.title.replace(/</g, "&lt;")}</span><span style="display:block;font-size:12px;color:#0a9f5c">knotfy.com/${l.slug}</span></a></td>`).join("")}</tr></table></div>` : "";
  const withCards = (text: string) => {
    const filled = text.includes("{showcase}") ? text : `${text}\n\n{showcase}`;
    const [a, ...rest] = filled.split("{showcase}");
    return plain(a) + cards + (rest.length ? plain(rest.join("")) : "");
  };
  const { sendEmail } = await import("@/lib/email");
  if (test) {
    const sample = ticked[0] ?? everyone[0] ?? { email: testTo, first: "there", handle: "yourname", last: null };
    const res = await sendEmail({ to: testTo, subject: `[Test] ${fill(subject, sample, app)}`, html: withCards(fill(body, sample, app)), fromName: "Tim at Knotfy", replyTo: "hello@knotfy.com" }).catch(() => null);
    return res && "ok" in res && res.ok ? { ok: `Test sent to ${testTo}, filled in as it would be for ${sample.email}. Check your inbox (and Promotions/Spam).` } : { error: "The test didn't go through (see Admin → Logs)." };
  }
  let sent = 0, failed = 0;
  for (const r of list) {
    const res = await sendEmail({ to: r.email, subject: fill(subject, r, app), html: withCards(fill(body, r, app)), fromName: "Tim at Knotfy", replyTo: "hello@knotfy.com" }).catch(() => null);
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
