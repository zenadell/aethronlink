import { NextResponse, type NextRequest } from "next/server";
import { runLifecycle } from "@/lib/mail/messages";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Daily nudges (no link yet, no chats yet, chats but no sales). Knotfy's own marketing runs in /api/cron/marketing. Protected by CRON_SECRET. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const lifecycle = await runLifecycle();
  // Given plans that ended: "your preview has ended" notice + email for sellers who haven't been back.
  const { noticeEndedGifts } = await import("@/lib/gifts");
  const giftsEnded = await noticeEndedGifts().catch(() => 0);
  const giftsWarned = await (await import("@/lib/gifts")).warnEndingGifts().catch(() => 0);
  // Unfinished pages: one personal "next step" email each, at most every 2 days.
  const progressSent = await (await import("@/lib/page-progress")).sendProgressNudges().catch(() => 0);
  const communitySent = await (await import("@/lib/community")).sendCommunityInvites().catch(() => 0);
  const comebacks = await (await import("@/lib/comeback")).sendComebacks().catch(() => 0);
  // Social links we can verify from outside (YouTube, Telegram, websites): tell sellers about dead ones.
  const socials = await (await import("@/lib/seller-alerts")).checkSellerSocials().catch(() => ({ checked: 0, told: 0 }));
  const instagram = await (await import("@/lib/instagram-lookup")).confirmInstagramLinks().catch(() => ({ off: true }));
  // Keep Admin → Logs to the last 14 days, and finished background jobs to the last 3.
  const { db } = await import("@/lib/db");
  const logsCleared = await db.sysLog.deleteMany({ where: { at: { lt: new Date(Date.now() - 14 * 864e5) } } }).then((r) => r.count).catch(() => 0);
  await db.aiJob.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 3 * 864e5) } } }).catch(() => null);
  // Banner videos the AI couldn't watch when they went up: try again (lib/clip-check.ts).
  const clipsWatched = await (await import("@/lib/clip-check")).watchMissed(2).catch(() => 0);
  return NextResponse.json({ ...lifecycle, clipsWatched, logsCleared, giftsEnded, giftsWarned, progressSent, communitySent, comebacks, socials, instagram });
}
