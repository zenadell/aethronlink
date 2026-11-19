import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { renderPoster } from "@/lib/posters/render";
import { isSize, normalizeDoc, parseDoc } from "@/lib/posters/schema";

export const runtime = "nodejs";

/**
 * POST { doc, size?, scale? } → PNG. Live preview for the template editor and the Studio
 * (any signed-in user; the document is rendered as sent, nothing is stored).
 */
export async function POST(req: Request) {
  if (!(await getUserId())) return new Response("Sign in", { status: 401 });
  const body = await req.json().catch(() => null) as { doc?: unknown; size?: unknown; scale?: unknown; download?: unknown } | null;
  if (!body?.doc) return new Response("Missing doc", { status: 400 });
  const doc = normalizeDoc(body.doc);
  const res = await renderPoster(doc, { size: isSize(body.size) ? body.size : doc.size, scale: Number(body.scale) || 1, headers: { "Cache-Control": "no-store" } });
  return res;
}

/** GET ?template=<id>&size=&scale= → a template with its sample content. Drafts are admin-only. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const t = await db.posterTemplate.findUnique({ where: { id: sp.get("template") ?? "" }, select: { layers: true, status: true, updatedAt: true } });
  if (!t) return new Response("Not found", { status: 404 });
  if (t.status !== "live") {
    const id = await getUserId();
    const u = id ? await db.user.findUnique({ where: { id }, select: { role: true } }) : null;
    if (u?.role !== "admin") return new Response("Not found", { status: 404 });
  }
  const doc = parseDoc(t.layers);
  const size = sp.get("size");
  return renderPoster(doc, { size: isSize(size) ? size : doc.size, scale: Number(sp.get("scale")) || 0.5, headers: { "Cache-Control": t.status === "live" ? "public, max-age=300" : "no-store" } });
}
