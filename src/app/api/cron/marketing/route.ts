import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Knotfy's own marketing, three runs a day (Lagos time): 6am writes today's launch-script post
 * (and emails for approval on designer days), 8am posts to X and LinkedIn, 7pm to Facebook,
 * Instagram, Threads and TikTok. Protected by CRON_SECRET.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const slot = req.nextUrl.searchParams.get("slot");
  if (slot === "draft") {
    const { ensureDailyDraft } = await import("@/lib/marketing/writer");
    return NextResponse.json(await ensureDailyDraft().catch((e) => ({ created: false, error: String(e) })));
  }
  if (slot === "morning" || slot === "evening") {
    const { runSlot } = await import("@/lib/marketing/autopost");
    return NextResponse.json(await runSlot(slot).catch((e) => ({ posted: false, error: String(e) })));
  }
  return NextResponse.json({ error: "slot must be draft, morning or evening" }, { status: 400 });
}
