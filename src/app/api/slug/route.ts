import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { normalizeSlug, slugError } from "@/lib/slug";

export async function GET(req: NextRequest) {
  const slug = normalizeSlug(req.nextUrl.searchParams.get("s") ?? "");
  const err = slugError(slug);
  if (err) return NextResponse.json({ slug, ok: false, reason: err });
  const taken = await db.link.findUnique({ where: { slug }, select: { id: true } });
  return NextResponse.json({ slug, ok: !taken, reason: taken ? "Already taken" : null });
}
