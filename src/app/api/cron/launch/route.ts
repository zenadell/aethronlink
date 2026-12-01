import { NextResponse, type NextRequest } from "next/server";
import { launchTick } from "@/lib/launch-mail";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Scheduled: sends the "hours to go" and "we're live" emails when it's time. Protected by CRON_SECRET. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const tick = await launchTick(150).catch((e) => ({ error: String(e) }));
  if (req.nextUrl.searchParams.get("nudge") !== "1") return NextResponse.json(tick);
  const { sendNudges } = await import("@/lib/launch-mail");
  return NextResponse.json({ tick, nudges: await sendNudges(90).catch((e) => ({ error: String(e) })) });
}
