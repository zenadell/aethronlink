import { NextResponse, type NextRequest } from "next/server";
import { runLifecycle } from "@/lib/mail/messages";
import { ensureDailyDraft } from "@/lib/marketing/writer";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Daily nudges (no link yet, no chats yet, chats but no sales) and today's marketing post. Protected by CRON_SECRET. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const lifecycle = await runLifecycle();
  // Knotfy's own social post for today (the founder posts it from Admin → Marketing).
  const marketing = await ensureDailyDraft().catch((e) => ({ created: false, error: String(e) }));
  // Given plans that ended: "your preview has ended" notice + email for sellers who haven't been back.
  const { noticeEndedGifts } = await import("@/lib/gifts");
  const giftsEnded = await noticeEndedGifts().catch(() => 0);
  // Keep Admin → Logs to the last 14 days, and finished background jobs to the last 3.
  const { db } = await import("@/lib/db");
  const logsCleared = await db.sysLog.deleteMany({ where: { at: { lt: new Date(Date.now() - 14 * 864e5) } } }).then((r) => r.count).catch(() => 0);
  await db.aiJob.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 3 * 864e5) } } }).catch(() => null);
  return NextResponse.json({ ...lifecycle, marketing, logsCleared, giftsEnded });
}
