import { db } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await db.promo.findUnique({ where: { id: (await params).id }, select: { image: true } });
  if (!p?.image) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.image), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, immutable" } });
}
