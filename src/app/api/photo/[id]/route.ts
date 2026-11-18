import { db } from "@/lib/db";

/** Profile logo and product photos. A new upload gets a new id, so responses can be cached forever. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await db.linkPhoto.findUnique({ where: { id }, select: { data: true } });
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
}
