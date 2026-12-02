"use server";
import { revalidatePath } from "next/cache";
import * as z from "zod/v4";
import { db } from "@/lib/db";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { askJSON } from "@/lib/ai";
import { sendEmail } from "@/lib/email";
import { founder, team } from "@/lib/mail";
import { renderEmail } from "@/lib/mail/template";
import { access, tierName } from "@/lib/plans";

/**
 * One-to-one emails from Admin → Emails: the founder writes (or asks the AI to draft) a reply or a
 * follow-up, previews it in Knotfy's email design and sends it from hello@knotfy.com. Replies come
 * back to hello@knotfy.com (forwarded to the Knotfy inbox). Every send is kept for the Sent history.
 */

export type DirectState = { ok?: string; error?: string } | undefined;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REPLY_TO = () => process.env.EMAIL_REPLY_TO || "hello@knotfy.com";

/** What we know about the recipient, so the AI writes to the right person with the right facts. */
async function recipientContext(to: string) {
  const u = await db.user.findUnique({
    where: { email: to.toLowerCase() },
    select: { id: true, name: true, businessName: true, plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, tier: true, createdAt: true, links: { select: { slug: true, title: true }, take: 3 } },
  });
  if (!u) return { user: null, text: `Recipient: ${to} (not a Knotfy user yet).` };
  const a = access(u);
  const plan = a.state === "pro" ? `${tierName(u.tier)} plan, paid` : a.state === "trial" ? `free trial, ${a.daysLeft} days left` : a.state;
  return {
    user: u,
    text: `Recipient: ${u.name} (${to}), business "${u.businessName ?? u.links[0]?.title ?? "not set"}". Account: ${plan}. Joined ${u.createdAt.toDateString()}. Links: ${u.links.map((l) => "/" + l.slug).join(", ") || "none yet"}.`,
  };
}

const Draft = z.object({
  subject: z.string().describe("Short subject. If replying, 'Re: ' + their subject or topic."),
  body: z.string().describe("The email: greeting line ('Hi Ada,'), then 1-4 short paragraphs separated by blank lines. Plain text, no signature (it is added automatically)."),
});

export async function draftDirectEmail(fd: FormData) {
  await requireAdmin();
  const to = String(fd.get("to") ?? "").trim().slice(0, 200);
  const brief = String(fd.get("brief") ?? "").trim().slice(0, 1200);
  const theirs = String(fd.get("theirs") ?? "").trim().slice(0, 4000);
  const as = fd.get("as") === "founder" ? founder() : team();
  const ctx = to ? (await recipientContext(to)).text : "Recipient: unknown.";
  const out = await askJSON(Draft,
    `You write one-to-one emails for Knotfy, a Nigerian platform for businesses that sell on WhatsApp (branded WhatsApp links, trust pages, sales tracking, AI assistant, posters, Explore directory, Boost ads). ` +
    `Write as ${as.name} (${as.title}): warm, clear, respectful and specific, like a helpful person at a good company. Short sentences. No hype, no emojis unless the brief asks. ` +
    `Never invent facts, prices, refunds, dates or promises that the brief or context doesn't give. If the brief is unclear, write the most helpful safe reply.`,
    `${ctx}\n${theirs ? `Their message we are replying to:\n"""${theirs}"""\n` : ""}What to say (from the founder): ${brief || "Reply helpfully to their message."}`,
    { effort: "low", maxTokens: 1500, name: "direct-email" });
  return out ?? { subject: theirs ? "Re: your message" : "A note from Knotfy", body: brief };
}

function contentFor(body: string, as: "team" | "founder") {
  const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);
  return {
    preheader: body.replace(/\s+/g, " ").slice(0, 110),
    heading: "",
    blocks: body.split(/\n\s*\n/).map((p) => ({ type: "p" as const, html: esc(p.trim()).replace(/\n/g, "<br>") })).filter((b) => b.html),
    signoff: as === "founder" ? founder() : team(),
  };
}

export async function sendDirectEmail(_: DirectState, fd: FormData): Promise<DirectState> {
  const admin = await requireAdmin();
  const to = String(fd.get("to") ?? "").trim().toLowerCase();
  const subject = String(fd.get("subject") ?? "").trim().slice(0, 160);
  const body = String(fd.get("body") ?? "").trim().slice(0, 8000);
  const as = fd.get("as") === "founder" ? "founder" : "team";
  if (!EMAIL.test(to)) return { error: "Enter a valid email address." };
  if (!subject || body.length < 5) return { error: "Add a subject and a message." };
  if (fd.get("confirm") !== "yes") return { error: `Tick the box to confirm sending to ${to}.` };
  const who = as === "founder" ? founder() : team();
  const res = await sendEmail({ to, subject, html: renderEmail(contentFor(body, as)), fromName: as === "founder" ? `${who.name} from Knotfy` : "Knotfy", replyTo: REPLY_TO() });
  const { user } = await recipientContext(to);
  await db.adminEmail.create({ data: { adminId: admin.id, userId: user?.id ?? null, to, subject, body, signedAs: as, status: res.ok ? "sent" : "failed", error: "reason" in res ? String(res.reason ?? "").slice(0, 300) : "" } });
  await audit(admin.id, res.ok ? "email.direct" : "email.direct_failed", user?.id ?? null, `${to} · ${subject}`);
  revalidatePath("/admin/emails");
  return res.ok ? { ok: `Sent to ${to}.` } : { error: `Not sent: ${"reason" in res ? res.reason : "the email provider refused it"}.` };
}
