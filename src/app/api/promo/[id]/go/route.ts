import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** "View offer": count the tap, then go where the offer points. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const p = await db.promo.update({ where: { id: (await params).id }, data: { clicks: { increment: 1 } }, select: { ctaHref: true } }).catch(() => null);
  return NextResponse.redirect(new URL(p?.ctaHref || "/", req.url), { status: 302 });
}

/** The pop-up was shown. */
export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await db.promo.update({ where: { id: (await params).id }, data: { views: { increment: 1 } } }).catch(() => null);
  return new NextResponse(null, { status: 204 });
}
