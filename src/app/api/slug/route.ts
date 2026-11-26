import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { normalizeSlug, slugError } from "@/lib/slug";

export async function GET(req: NextRequest) {
  const slug = normalizeSlug(req.nextUrl.searchParams.get("s") ?? "");
  const err = slugError(slug);
  if (err) return NextResponse.json({ slug, ok: false, reason: err });
  let taken = !!(await db.link.findUnique({ where: { slug }, select: { id: true } }));
  if (!taken) {
    const { reservedBy } = await import("@/lib/launch");
    const { getUserId } = await import("@/lib/auth");
    const r = await reservedBy(slug);
    if (r) {
      const uid = await getUserId();
      const me = uid ? await db.user.findUnique({ where: { id: uid }, select: { email: true } }) : null;
      taken = r.email !== me?.email.toLowerCase();
    }
  }
  return NextResponse.json({ slug, ok: !taken, reason: taken ? "Already taken" : null });
}
