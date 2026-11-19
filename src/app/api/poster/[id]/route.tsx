import { db } from "@/lib/db";
import { renderPoster } from "@/lib/posters/render";
import { isSize, parseDoc } from "@/lib/posters/schema";

export const runtime = "nodejs";

/** A saved seller poster. Saved posters never change (edits make a new row), so the image caches forever. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await db.poster.findUnique({ where: { id: (await params).id }, select: { doc: true, size: true } });
  if (!p) return new Response("Not found", { status: 404 });
  const download = new URL(req.url).searchParams.get("download") === "1";
  return renderPoster(parseDoc(p.doc), {
    size: isSize(p.size) ? p.size : undefined,
    headers: { "Cache-Control": "public, max-age=31536000, immutable", ...(download ? { "Content-Disposition": `attachment; filename="knotfy-poster-${(await params).id.slice(-6)}.png"` } : {}) },
  });
}
