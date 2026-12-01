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
