import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";

/** Small preview of a library design, for the browse grid. Signed-in users only; drafts stay admin-only. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUserId();
  if (!uid) return new Response("Not found", { status: 404 });
  const t = await db.posterTemplate.findUnique({ where: { id: (await params).id }, select: { thumb: true, status: true } });
  if (!t?.thumb) return new Response("Not found", { status: 404 });
  if (t.status !== "live" && t.status !== "library") {
    const u = await db.user.findUnique({ where: { id: uid }, select: { role: true } });
    if (u?.role !== "admin") return new Response("Not found", { status: 404 });
  }
  return new Response(new Uint8Array(t.thumb), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" } });
}
