import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { isAccent, isPattern, isType, POST_SIZES, renderPost, type PostSize, type SignatureLayout } from "@/lib/marketing/image";
import { renderSwap, type OutSize, type SwapData } from "@/lib/posters/swap";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Knotfy's own ad posters, drawn at full size (1080 wide): the preview in Admin → Ad posters and the
 * download are the same picture. POST JSON:
 * - { kind: "signature", layout, copy, accent, type, pattern, photo?, size }
 * - { kind: "swap", id, edits, size, fit }  (also remembers the words for next time)
 */
const LAYOUTS = ["statement", "minimal", "steps", "stat", "product", "magazine", "arch", "duo", "badge", "menu", "event", "phone"];
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");

export async function POST(req: Request) {
  const uid = await getUserId();
  const u = uid ? await db.user.findUnique({ where: { id: uid }, select: { role: true } }) : null;
  if (u?.role !== "admin") return new Response("Not found", { status: 404 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return new Response("Bad request", { status: 400 });
  const download = b.download === true;
  const headers = (name: string): Record<string, string> => ({ "Content-Type": "image/png", "Cache-Control": "no-store", ...(download ? { "Content-Disposition": `attachment; filename="${name}.png"` } : {}) });

  if (b.kind === "signature") {
    const size: PostSize = typeof b.size === "string" && b.size in POST_SIZES ? (b.size as PostSize) : "portrait";
    const layout = (LAYOUTS.includes(String(b.layout)) ? b.layout : "statement") as SignatureLayout;
    const c = (b.copy ?? {}) as Record<string, unknown>;
    const copy = {
      kicker: str(c.kicker, 60), headline: str(c.headline, 120), sub: str(c.sub, 200), cta: str(c.cta, 30), stat: str(c.stat, 30),
      points: Array.isArray(c.points) ? c.points.slice(0, 6).map((p) => str(p, 60)).filter(Boolean) : [],
      price: str(c.price, 20) || undefined, oldPrice: str(c.oldPrice, 20) || undefined,
    };
    const photo = typeof b.photo === "string" && b.photo.length < 6_000_000 && PHOTO.test(b.photo) ? b.photo : null;
    const img = await renderPost({ layout, copy, brand: null, photos: photo ? [photo] : [], screenshot: photo, accent: isAccent(b.accent) ? b.accent : "emerald", type: isType(b.type) ? b.type : "modern", pattern: isPattern(b.pattern) ? b.pattern : "none", size });
    const png = Buffer.from(await img.arrayBuffer());
    return new Response(new Uint8Array(png), { headers: headers(`knotfy-${layout}-${size}`) });
  }

  if (b.kind === "swap" && typeof b.id === "string") {
    const a = await db.adPoster.findUnique({ where: { id: b.id }, select: { sourceImage: true, cleanImage: true, data: true, name: true } });
    if (!a?.sourceImage || !a.cleanImage) return new Response("Not found", { status: 404 });
    const edits = Object.fromEntries(Object.entries((b.edits ?? {}) as Record<string, unknown>).filter(([, v]) => typeof v === "string").map(([k, v]) => [k, (v as string).slice(0, 160)]));
    const fonts = Object.fromEntries(Object.entries((b.fonts ?? {}) as Record<string, unknown>).filter(([, v]) => typeof v === "string" && /^[A-Za-z0-9 ]{2,60}\|\d{3}$/.test(v as string)).map(([k, v]) => [k, v as string]));
    const size: OutSize = b.size === "square" || b.size === "portrait" || b.size === "story" ? b.size : "original";
    const fit = b.fit === "fill" ? "fill" : "fit";
    const r = await renderSwap({ data: JSON.parse(a.data) as SwapData, source: Buffer.from(a.sourceImage), clean: Buffer.from(a.cleanImage), edits, fonts, size, fit });
    if (b.peek !== true && !download) await db.adPoster.update({ where: { id: b.id }, data: { state: JSON.stringify({ edits, fonts, size, fit }) } });
    const slug = a.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "poster";
    return new Response(new Uint8Array(r.png), { headers: { ...headers(`knotfy-${slug}-${size}`), "X-Shrunk": JSON.stringify(r.shrunk) } });
  }
  return new Response("Bad request", { status: 400 });
}

export const runtime = "nodejs";
