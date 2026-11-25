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
  const p = await db.marketingPost.findUnique({ where: { id }, select: { layout: true, copy: true, screenshot: true, design: true, designImageId: true } });
  if (!p) return new Response("Not found", { status: 404 });
  const download = new URL(req.url).searchParams.get("download") === "1";
  // Instagram only accepts JPEG: ?format=jpg converts whichever image this post has.
  if (new URL(req.url).searchParams.get("format") === "jpg") {
    const sharp = (await import("sharp")).default;
    let png: Buffer;
    if (p.design === "ready" && p.designImageId) {
      const img = await db.posterAiImage.findUnique({ where: { id: p.designImageId }, select: { data: true } });
      png = Buffer.from(img?.data ?? new Uint8Array());
    } else {
      const layout = (LAYOUTS as readonly string[]).includes(p.layout) ? (p.layout as Layout) : "statement";
      const shot = p.screenshot ? `data:image/jpeg;base64,${Buffer.from(p.screenshot).toString("base64")}` : null;
      png = Buffer.from(await (await renderPost({ layout, copy: parseCopy(p.copy), screenshot: shot })).arrayBuffer());
    }
    const jpg = await sharp(png).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer();
    return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=300" } });
  }
  // A designer poster (library design remade by the engine), once it's ready.
  if (p.design === "ready" && p.designImageId) {
    const img = await db.posterAiImage.findUnique({ where: { id: p.designImageId }, select: { data: true, mime: true } });
    if (img) return new Response(Buffer.from(img.data), { headers: { "Content-Type": img.mime, "Cache-Control": "public, max-age=300", ...(download ? { "Content-Disposition": `attachment; filename="knotfy-post-${id.slice(-6)}.${img.mime.includes("png") ? "png" : "jpg"}"` } : {}) } });
  }
  const layout = (LAYOUTS as readonly string[]).includes(p.layout) ? (p.layout as Layout) : "statement";
  const shot = p.screenshot ? `data:image/jpeg;base64,${Buffer.from(p.screenshot).toString("base64")}` : null;
  return renderPost({
    layout, copy: parseCopy(p.copy), screenshot: shot,
    headers: { "Cache-Control": "public, max-age=300", ...(download ? { "Content-Disposition": `attachment; filename="knotfy-post-${id.slice(-6)}.png"` } : {}) },
  });
}
