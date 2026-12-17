import { db } from "@/lib/db";

/** A seller's banner clip. A new upload gets a new id, so browsers and the network edge can keep it for ever. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await db.linkPhoto.findFirst({ where: { id: (await params).id, kind: "bannervideo" }, select: { data: true } });
  if (!p) return new Response("Not found", { status: 404 });
  const bytes = new Uint8Array(p.data);
  const type = bytes[0] === 0x1a ? "video/webm" : "video/mp4";
  return new Response(bytes, { headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
