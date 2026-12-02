import { NextResponse, type NextRequest } from "next/server";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";

/** "Fix my message": open the seller's first link settings with the guide on the starting message. */
export async function GET(req: NextRequest) {
  const uid = await getUserId().catch(() => null);
  if (!uid) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`, req.url));
  const link = await db.link.findFirst({ where: { userId: uid }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!link) return NextResponse.redirect(new URL("/dashboard/links/new", req.url));
  const to = new URL(`/dashboard/links/${link.id}`, req.url);
  to.searchParams.set("guide", "message");
  for (const k of ["from", "nudge"]) { const v = req.nextUrl.searchParams.get(k); if (v) to.searchParams.set(k, v); }
  return NextResponse.redirect(to);
}
