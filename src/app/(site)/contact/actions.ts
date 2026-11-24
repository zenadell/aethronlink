"use server";
import { headers } from "next/headers";
import { sendEmail } from "@/lib/email";

import { TOPICS, type Topic } from "./topics";

/** Contact form: each topic goes to its own inbox, with Reply-To set to the sender so a reply goes straight back. */

const recent = new Map<string, number[]>(); // ip → send times (per server instance; enough to stop floods)
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function sendContact(fd: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  // Bots fill the hidden field or submit instantly.
  if (String(fd.get("company_site") ?? "")) return { ok: true };
  if (Date.now() - Number(fd.get("t") ?? 0) < 2500) return { ok: false, error: "That was quick! Please try again." };
  const topic = (String(fd.get("topic") ?? "") in TOPICS ? String(fd.get("topic")) : "other") as Topic;
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 120);
  const link = String(fd.get("link") ?? "").trim().slice(0, 120);
  const message = String(fd.get("message") ?? "").trim().slice(0, 4000);
  if (!name) return { ok: false, error: "Please add your name." };
  if (!EMAIL.test(email)) return { ok: false, error: "Please add an email address we can reply to." };
  if (message.length < 10) return { ok: false, error: "Please tell us a little more (at least a sentence)." };

  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < 3600e3);
  if (times.length >= 5) return { ok: false, error: "You've sent a few messages already. We'll reply soon; please wait a little before sending more." };
  recent.set(ip, [...times, now]);

  const t = TOPICS[topic];
  const r = await sendEmail({
    to: t.to, replyTo: email, fromName: "Knotfy contact form",
    subject: `[${t.label}] ${name}${link ? ` · ${link}` : ""}`,
    html: `<p><b>${esc(name)}</b> &lt;${esc(email)}&gt;${link ? `<br/>Knotfy link: ${esc(link)}` : ""}</p><p style="white-space:pre-wrap">${esc(message)}</p><p style="color:#888">Topic: ${t.label}. Reply to this email to answer them directly.</p>`,
  });
  if (!r.ok) return { ok: false, error: "We couldn't send that just now. Please try again in a minute." };
  // A copy for the sender, so they know it arrived.
  await sendEmail({
    to: email, replyTo: t.to, subject: "We got your message · Knotfy",
    html: `<p>Hi ${esc(name.split(" ")[0])},</p><p>Thanks for writing to Knotfy. Your message reached our ${t.label.toLowerCase()} team and we'll reply to this email, usually within a day.</p><p style="color:#666;white-space:pre-wrap;border-left:3px solid #e5e5e5;padding-left:12px">${esc(message)}</p><p>Knotfy</p>`,
  }).catch(() => null);
  return { ok: true };
}
