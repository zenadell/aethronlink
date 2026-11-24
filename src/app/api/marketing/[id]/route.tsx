import { db } from "@/lib/db";
import { renderPost } from "@/lib/marketing/image";
import { LAYOUTS, parseCopy, type Layout } from "@/lib/marketing/writer";

export const runtime = "nodejs";

/**
 * A Knotfy social post image (PNG). Public on purpose: the social networks fetch the picture from
 * this address when a post is published automatically. ?download=1 saves it as a file.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const p = await db.marketingPost.findUnique({ where: { id }, select: { layout: true, copy: true, screenshot: true } });
  if (!p) return new Response("Not found", { status: 404 });
  const download = new URL(req.url).searchParams.get("download") === "1";
  const layout = (LAYOUTS as readonly string[]).includes(p.layout) ? (p.layout as Layout) : "statement";
  const shot = p.screenshot ? `data:image/jpeg;base64,${Buffer.from(p.screenshot).toString("base64")}` : null;
  return renderPost({
    layout, copy: parseCopy(p.copy), screenshot: shot,
    headers: { "Cache-Control": "public, max-age=300", ...(download ? { "Content-Disposition": `attachment; filename="knotfy-post-${id.slice(-6)}.png"` } : {}) },
  });
}
