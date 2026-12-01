import "server-only";
import { db } from "./db";
import { launchNow, positionOf } from "./launch";

/**
 * The waiting-list emails that go out by themselves:
 * - "Hours to go" once Knotfy is less than 12 hours from opening;
 * - "The doors are open" once the launch time has passed.
 * Called by the scheduled jobs (four times a day) and whenever someone opens the launch page, so
 * the live email goes out within moments of the doors opening. Each person is claimed before their
 * email is sent, so two runs at once never send twice.
 */
export const REMIND_HOURS = 12;

export async function launchTick(limit = 40) {
  const l = await launchNow();
  if (!l.at) return { did: "nothing" as const };
  const left = new Date(l.at).getTime() - Date.now();
  // Once the launch time has passed, the "we're live" email goes out even if the switch was turned off.
  if (left <= 0) return { did: "live" as const, ...(await sendLive(limit)) };
  if (l.on && left <= REMIND_HOURS * 36e5) return { did: "reminder" as const, ...(await sendReminders(limit, l.at)) };
  return { did: "nothing" as const };
}

export async function sendReminders(limit: number, at: string | null) {
  const { sendEmail } = await import("./email");
  const { waitlistReminderEmail } = await import("./mail/waitlist");
  const rows = await db.waitlist.findMany({ where: { remindAt: null, launchMailAt: null, source: { not: "tester" } }, orderBy: [{ refs: "desc" }, { createdAt: "asc" }], take: limit });
  let sent = 0;
  for (const w of rows) {
    const claimed = await db.waitlist.updateMany({ where: { id: w.id, remindAt: null }, data: { remindAt: new Date() } });
    if (!claimed.count) continue;
    const m = waitlistReminderEmail({ position: await positionOf(w), code: w.code, handle: w.handle, launchAt: at });
    const r = await sendEmail({ to: w.email, subject: m.subject, html: m.html }).catch(() => ({ ok: false }));
    if (r.ok) sent++; else await db.waitlist.update({ where: { id: w.id }, data: { remindAt: null } }); // try again next run
  }
  return { sent, left: await db.waitlist.count({ where: { remindAt: null, launchMailAt: null, source: { not: "tester" } } }) };
}

export async function sendLive(limit: number) {
  const { sendEmail } = await import("./email");
  const { waitlistLiveEmail } = await import("./mail/waitlist");
  const rows = await db.waitlist.findMany({ where: { launchMailAt: null, source: { not: "tester" } }, orderBy: [{ refs: "desc" }, { createdAt: "asc" }], take: limit });
  let sent = 0;
  for (const w of rows) {
    const claimed = await db.waitlist.updateMany({ where: { id: w.id, launchMailAt: null }, data: { launchMailAt: new Date() } });
    if (!claimed.count) continue;
    const m = waitlistLiveEmail({ email: w.email, handle: w.handle });
    const r = await sendEmail({ to: w.email, subject: m.subject, html: m.html }).catch(() => ({ ok: false }));
    if (r.ok) sent++; else await db.waitlist.update({ where: { id: w.id }, data: { launchMailAt: null } });
  }
  return { sent, left: await db.waitlist.count({ where: { launchMailAt: null, source: { not: "tester" } } }) };
}

/**
 * After launch, follow up with waiting-list people who haven't finished: no account yet, or an
 * account with no page. At most 4 emails each (launch day 7 AM and 2 PM Lagos time, then the
 * same next day), at least 5 hours apart, and never once they have a page (marked nudges = 99). Run by the 7 AM and
 * 2 PM scheduled jobs.
 */
export const MAX_NUDGES = 4;
export async function sendNudges(limit = 60) {
  const l = await launchNow();
  if (!l.at || new Date(l.at).getTime() > Date.now()) return { sent: 0, done: 0 };
  const { sendEmail } = await import("./email");
  const { waitlistSignupNudgeEmail, waitlistPageNudgeEmail } = await import("./mail/waitlist");
  const gap = new Date(Date.now() - 5 * 36e5);
  const rows = await db.waitlist.findMany({
    where: { nudges: { lt: MAX_NUDGES }, launchMailAt: { not: null }, OR: [{ nudgedAt: null }, { nudgedAt: { lt: gap } }] },
    orderBy: { createdAt: "asc" }, take: limit,
  });
  let sent = 0, done = 0;
  for (const w of rows) {
    const sel = { id: true, emailTips: true, _count: { select: { links: true } } } as const;
    const user = (await db.user.findUnique({ where: { email: w.email.toLowerCase() }, select: sel })) ?? (await db.user.findUnique({ where: { email: w.email }, select: sel }));
    if (user && (user._count.links > 0 || !user.emailTips)) { await db.waitlist.update({ where: { id: w.id }, data: { nudges: 99 } }); done++; continue; }
    const claimed = await db.waitlist.updateMany({ where: { id: w.id, nudges: w.nudges }, data: { nudges: w.nudges + 1, nudgedAt: new Date() } });
    if (!claimed.count) continue;
    const n = w.nudges + 1;
    const m = user ? waitlistPageNudgeEmail({ handle: w.handle, n }) : waitlistSignupNudgeEmail({ email: w.email, handle: w.handle, n });
    const r = await sendEmail({ to: w.email, subject: m.subject, html: m.html }).catch(() => ({ ok: false }));
    if (r.ok) sent++; else await db.waitlist.update({ where: { id: w.id }, data: { nudges: w.nudges, nudgedAt: w.nudgedAt } });
  }
  return { sent, done };
}
