import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";

/** The founder's uploaded reference image, for side-by-side review. Admin only: it may be someone else's design. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUserId();
  const u = uid ? await db.user.findUnique({ where: { id: uid }, select: { role: true } }) : null;
  if (u?.role !== "admin") return new Response("Not found", { status: 404 });
  const t = await db.posterTemplate.findUnique({ where: { id: (await params).id }, select: { sourceImage: true } });
  if (!t?.sourceImage) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(t.sourceImage), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" } });
}
