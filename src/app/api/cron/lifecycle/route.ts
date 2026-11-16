import { NextResponse, type NextRequest } from "next/server";
import { runLifecycle } from "@/lib/mail/messages";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Daily nudges (no link yet, no chats yet, chats but no sales). Protected by CRON_SECRET. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await runLifecycle());
}
