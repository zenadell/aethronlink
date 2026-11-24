"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { blankDoc } from "@/lib/posters/draft";
import { findDuplicate, fingerprint, label, prepare, tagsFrom } from "@/lib/posters/library";
import { sizeForAspect } from "@/lib/posters/schema";

/**
 * Library imports: many designs at once (images, ZIPs, Pinterest boards). Each design costs one small
 * AI labelling call; nothing else runs until a seller picks it.
 */

type Out = { ok: true; id: string; name: string } | { ok: false; error: string; skipped?: "duplicate" | "not_poster" | "small" };
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const pinUrl = (id: string) => `https://www.pinterest.com/pin/${id}/`;

async function ingest(input: Buffer, o: { adminId: string; origin: "upload" | "pinterest"; sourceUrl: string; fallbackName: string }): Promise<Out> {
  let p: Awaited<ReturnType<typeof prepare>>;
  try { p = await prepare(input); } catch { return { ok: false, error: "That file isn't a readable image." }; }
  if (Math.min(p.width, p.height) < 300) return { ok: false, error: "Too small to use (under 300px).", skipped: "small" };
  const hash = await fingerprint(p.bytes);
  if (await findDuplicate(hash)) return { ok: false, error: "Already in the library.", skipped: "duplicate" };
  const l = await label(p.thumb);
  if (l && !l.isPoster) return { ok: false, error: "Not a poster design, skipped.", skipped: "not_poster" };
  const size = sizeForAspect(p.width, p.height);
  const row = await db.posterTemplate.create({
    data: {
      name: (l?.name || o.fallbackName || "Imported design").slice(0, 60), category: l?.category ?? "general", sizes: size,
      layers: JSON.stringify(blankDoc(size)), sourceImage: new Uint8Array(p.bytes), thumb: new Uint8Array(p.thumb),
      mode: "reference", status: "library", origin: o.origin, sourceUrl: o.sourceUrl.slice(0, 500),
      tags: l ? JSON.stringify(tagsFrom(l)) : "", hash, createdById: o.adminId,
    },
    select: { id: true, name: true },
  });
  return { ok: true, id: row.id, name: row.name };
}

/** One image from the admin's computer (the browser downsizes it and unpacks ZIPs first). */
export async function importImage(fd: FormData): Promise<Out> {
  const admin = await requireAdmin();
  const m = String(fd.get("image") ?? "").match(DATA_URL);
  if (!m) return { ok: false, error: "That file isn't a JPEG, PNG or WebP image." };
  const name = String(fd.get("fileName") ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim();
  return ingest(Buffer.from(m[2], "base64"), { adminId: admin.id, origin: "upload", sourceUrl: String(fd.get("sourceUrl") ?? ""), fallbackName: name });
}

type Pin = { id: string; image: string; title: string };

/** Pins on a public Pinterest board (or a profile's latest pins), through Pinterest's own embed feed. Newest 50 per board. */
export async function readPinterestBoard(link: string): Promise<{ ok: true; board: string; pins: Pin[]; already: number } | { ok: false; error: string }> {
  await requireAdmin();
  let url: URL;
  try { url = new URL(link.trim().startsWith("http") ? link.trim() : `https://${link.trim()}`); } catch { return { ok: false, error: "Paste a Pinterest board link, like pinterest.com/yourname/flyers." }; }
  if (url.hostname === "pin.it") {
    // Short share links redirect to the board.
    const r = await fetch(url, { redirect: "manual" }).catch(() => null);
    const to = r?.headers.get("location");
    if (!to) return { ok: false, error: "Couldn't open that short link. Paste the full board link instead." };
    url = new URL(to, url);
  }
  if (!/(^|\.)pinterest\.[a-z.]+$/.test(url.hostname)) return { ok: false, error: "That isn't a Pinterest link." };
  const [user, board, section] = url.pathname.split("/").filter(Boolean);
  if (!user || user === "pin") return { ok: false, error: "Paste a board link (pinterest.com/yourname/board-name), not a single pin." };
  const api = board
    ? `https://widgets.pinterest.com/v3/pidgets/boards/${encodeURIComponent(user)}/${encodeURIComponent(board)}${section ? `/${encodeURIComponent(section)}` : ""}/pins/`
    : `https://widgets.pinterest.com/v3/pidgets/users/${encodeURIComponent(user)}/pins/`;
  const res = await fetch(api, { headers: { "User-Agent": "Mozilla/5.0 (Knotfy poster library)" }, cache: "no-store" }).catch(() => null);
  const body = res ? ((await res.json().catch(() => null)) as { status?: string; data?: { board?: { name?: string }; user?: { full_name?: string }; pins?: { id: string; is_video?: boolean; description?: string; images?: Record<string, { url: string }> }[] } } | null) : null;
  if (!body || body.status !== "success" || !body.data?.pins) return { ok: false, error: "Pinterest couldn't find that board. Check it's public (not secret) and the link is right." };
  const pins = body.data.pins.filter((p) => !p.is_video && p.images).map((p) => {
    const best = p.images!["564x"]?.url ?? Object.values(p.images!).at(-1)?.url ?? "";
    return { id: String(p.id), image: best, title: (p.description ?? "").trim().slice(0, 60) };
  }).filter((p) => p.image.startsWith("https://i.pinimg.com/"));
  const have = new Set((await db.posterTemplate.findMany({ where: { sourceUrl: { in: pins.map((p) => pinUrl(p.id)) } }, select: { sourceUrl: true } })).map((r) => r.sourceUrl));
  const fresh = pins.filter((p) => !have.has(pinUrl(p.id)));
  return { ok: true, board: body.data.board?.name ?? body.data.user?.full_name ?? board ?? user, pins: fresh, already: pins.length - fresh.length };
}

/** Downloads one pin's picture (the largest Pinterest offers) and adds it to the library. */
export async function importPin(pin: Pin): Promise<Out> {
  const admin = await requireAdmin();
  if (!/^\d+$/.test(pin.id) || !pin.image.startsWith("https://i.pinimg.com/")) return { ok: false, error: "Not a Pinterest image." };
  const sizes = ["originals", "736x"].map((s) => pin.image.replace(/^https:\/\/i\.pinimg\.com\/[^/]+\//, `https://i.pinimg.com/${s}/`));
  let buf: Buffer | null = null;
  for (const u of [...sizes, pin.image]) {
    const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (Knotfy poster library)" } }).catch(() => null);
    if (r?.ok && (r.headers.get("content-type") ?? "").startsWith("image/")) { buf = Buffer.from(await r.arrayBuffer()); break; }
  }
  if (!buf) return { ok: false, error: "Couldn't download this pin's picture." };
  return ingest(buf, { adminId: admin.id, origin: "pinterest", sourceUrl: pinUrl(pin.id), fallbackName: pin.title });
}

/** Labels designs that were imported while the AI was unavailable (10 at a time). */
export async function labelPending(): Promise<{ done: number; left: number }> {
  await requireAdmin();
  const rows = await db.posterTemplate.findMany({ where: { status: "library", tags: "" }, select: { id: true, thumb: true }, take: 10 });
  let done = 0;
  for (const r of rows) {
    if (!r.thumb) continue;
    const l = await label(Buffer.from(r.thumb));
    if (!l) continue;
    await db.posterTemplate.update({ where: { id: r.id }, data: { name: l.name.slice(0, 60), category: l.category, tags: JSON.stringify(tagsFrom(l)) } });
    done++;
  }
  const left = await db.posterTemplate.count({ where: { status: "library", tags: "" } });
  revalidatePath("/admin/posters/library");
  return { done, left };
}

export async function removeFromLibrary(id: string) {
  const admin = await requireAdmin();
  await db.posterTemplate.deleteMany({ where: { id, status: "library" } });
  await audit(admin.id, "poster.library.remove", id);
  revalidatePath("/admin/posters/library");
}

export async function finishImport(n: number, how: string) {
  const admin = await requireAdmin();
  if (n > 0) await audit(admin.id, "poster.library.import", null, `${n} designs · ${how}`);
  revalidatePath("/admin/posters/library");
  revalidatePath("/admin/posters");
}
