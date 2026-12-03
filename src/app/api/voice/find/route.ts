import { NextResponse } from "next/server";
import { findBusinesses, voiceAuthorized } from "@/lib/calls";

/** "Which business were you calling?": the caller's words → up to 4 matching businesses with the assistant on. */
export async function POST(req: Request) {
  if (!voiceAuthorized(req)) return NextResponse.json({ ok: false }, { status: 401 });
  const { q } = (await req.json().catch(() => ({}))) as { q?: string };
  const found = await findBusinesses(String(q ?? "").slice(0, 120));
  return NextResponse.json({ ok: true, found });
}
