import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "../db";
import { sendEmail } from "../email";
import { signToken } from "../tokens";
import { renderEmail, type EmailContent } from "./template";

export type MailUser = { id: string; email: string; name: string; emailTips: boolean };
export const appUrl = () => process.env.NEXT_PUBLIC_APP_URL ?? "";
/** The founder who signs the welcome email. */
export const founder = () => ({ name: process.env.FOUNDER_NAME || "Tim", title: process.env.FOUNDER_TITLE || "Founder, Knotfy" });
/** The team identity used for onboarding tips and support emails. */
export const team = () => ({ name: "Knotfy Team", title: "Seller Support" });

/**
 * Sends one email at most once per (user, kind, key). The log row is claimed first, so two
 * requests racing can't both send. If the provider fails, the claim is released for a retry.
 * `tips: true` marks optional emails that respect the user's unsubscribe choice.
 */
export async function deliver(user: MailUser, kind: string, key: string, subject: string, content: EmailContent, opts: { tips?: boolean; fromName?: string } = {}) {
  if (opts.tips && !user.emailTips) return { skipped: "unsubscribed" as const };
  let logId: string;
  try {
    logId = (await db.emailLog.create({ data: { userId: user.id, kind, key } })).id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { skipped: "already_sent" as const };
    throw e;
  }
  let headers: Record<string, string> | undefined;
  if (opts.tips) {
    const unsub = `${appUrl()}/api/email/unsubscribe?t=${await signToken("unsub", user.id, { what: "tips" }, "365d")}`;
    content = { ...content, unsubscribeUrl: unsub };
    headers = { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
  }
  const res = await sendEmail({ to: user.email, subject, html: renderEmail(content), headers, fromName: opts.fromName });
  // Every email shows in Admin → Logs: sent, or refused and why (address shown partly hidden).
  const { log } = await import("../syslog");
  const masked = user.email.replace(/^(.{2}).*(@.*)$/, "$1•••$2");
  log("email", res.ok ? "info" : "error", res.ok ? `“${subject.slice(0, 80)}” sent` : `“${subject.slice(0, 80)}” NOT sent`, { kind, to: masked, ...(res.ok ? {} : { status: res.status ?? null, reason: "reason" in res ? String(res.reason ?? "").slice(0, 300) : null }) });
  if (!res.ok) {
    // Release the claim so a later run can retry, and record why it failed (never silent).
    await db.emailLog.delete({ where: { id: logId } }).catch(() => {});
    await db.emailFailure.create({ data: { userId: user.id, to: user.email, kind, subject: subject.slice(0, 200), status: res.status ?? 0, reason: ("reason" in res ? String(res.reason ?? "") : "").slice(0, 500) } }).catch(() => {});
  }
  return { sent: res.ok };
}

/** True if this kind was sent to the user within the last `seconds` (for resend buttons). */
export async function sentRecently(userId: string, kind: string, seconds = 60) {
  return !!(await db.emailLog.findFirst({ where: { userId, kind, sentAt: { gte: new Date(Date.now() - seconds * 1000) } }, select: { id: true } }));
}
