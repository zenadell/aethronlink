import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { positionOf } from "@/lib/launch";

export const dynamic = "force-dynamic";

/** From the email's "Reserve my name" link: their place on the list, by their private code. */
export async function GET(req: NextRequest) {
  const code = (req.nextUrl.searchParams.get("code") ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
  const w = code ? await db.waitlist.findUnique({ where: { code } }) : null;
  if (!w) return NextResponse.json({ ok: false }, { status: 404 });
  return NextResponse.json({ ok: true, again: true, position: await positionOf(w), code: w.code, handle: w.handle, total: await db.waitlist.count() }, { headers: { "Cache-Control": "no-store" } });
}
