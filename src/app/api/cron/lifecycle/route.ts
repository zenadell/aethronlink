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
  return NextResponse.json({ ...lifecycle, marketing });
}
