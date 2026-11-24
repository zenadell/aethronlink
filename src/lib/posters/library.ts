import "server-only";
import sharp from "sharp";
import * as z from "zod/v4";
import { db } from "../db";
import { askJSON } from "../ai";
import { CATEGORIES, type Category } from "./schema";

/**
 * Poster library: designs imported in bulk (uploads, ZIPs, Pinterest boards). Importing is cheap:
 * we keep the picture, a small preview, a fingerprint (to skip duplicates) and a few AI labels.
 * The expensive work only happens when a seller picks a design: the premium engine remakes it
 * for them (premium.ts), and works out the design's text slots then, once (lazy).
 */

export const OCCASIONS = ["sale", "new_arrival", "launch", "restock", "holiday", "christmas", "valentine", "black_friday", "easter", "ramadan", "event", "announcement", "menu", "giveaway", "general"] as const;
export const STYLES = ["minimal", "bold", "luxury", "elegant", "playful", "modern", "retro", "cute", "corporate", "festive"] as const;
export type Tags = { occasions: string[]; styles: string[]; colors: string[]; words: string; description: string; hasPhotoSpot: boolean; quality: number };
export const emptyTags = (): Tags => ({ occasions: [], styles: [], colors: [], words: "", description: "", hasPhotoSpot: true, quality: 3 });
export const parseTags = (s: string): Tags => { try { return { ...emptyTags(), ...(JSON.parse(s) as Partial<Tags>) }; } catch { return emptyTags(); } };

/* ── Pictures ── */

/** Normalises an upload: upright, at most 1600px, JPEG. Returns the stored image and its preview. */
export async function prepare(input: Buffer) {
  const img = sharp(input, { failOn: "none" }).rotate();
  const meta = await img.metadata();
  if (!meta.width || !meta.height) throw new Error("not an image");
  const bytes = await img.clone().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
  const thumb = await sharp(bytes).resize({ width: 480, withoutEnlargement: true }).jpeg({ quality: 76 }).toBuffer();
  const m = await sharp(bytes).metadata();
  return { bytes, thumb, width: m.width ?? meta.width, height: m.height ?? meta.height };
}

/** 64-bit "difference hash": near-identical pictures (resized, re-saved, slightly cropped) get near-identical hashes. */
export async function fingerprint(bytes: Buffer) {
  const px = await sharp(bytes).grayscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
  let bits = "";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += px[y * 9 + x] > px[y * 9 + x + 1] ? "1" : "0";
  let hex = "";
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}
const distance = (a: string, b: string) => {
  let n = 0;
  for (let i = 0; i < 16; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { n += x & 1; x >>= 1; } }
  return n;
};

/** The id of an existing design that looks the same, if any. */
export async function findDuplicate(hash: string) {
  const rows = await db.posterTemplate.findMany({ where: { hash: { not: "" } }, select: { id: true, hash: true } });
  return rows.find((r) => distance(r.hash, hash) <= 5)?.id ?? null;
}

/* ── Labels (one cheap vision call per design, on a small preview) ── */

const LabelSchema = z.object({
  isPoster: z.boolean().describe("true if this is a promotional poster/flyer/social graphic a business could adapt; false for plain photos, screenshots, memes, infographics or unreadable images"),
  name: z.string().describe("2-4 word name for the look, e.g. 'Gold luxury sale', 'Pastel new arrival'"),
  category: z.enum(CATEGORIES).describe("What kind of business it suits best"),
  occasions: z.array(z.enum(OCCASIONS)).describe("1-3 occasions it fits"),
  styles: z.array(z.enum(STYLES)).describe("1-3 styles"),
  colors: z.array(z.string()).describe("2-4 main colours in plain words, e.g. 'black', 'gold', 'pastel pink'"),
  words: z.string().describe("The main words visible on it, max 12 words"),
  description: z.string().describe("One short sentence: what's on it and the layout, e.g. 'Big product photo on the left, bold price badge, dark background'"),
  hasPhotoSpot: z.boolean().describe("Has a clear spot for a product photo"),
  quality: z.number().describe("1-5: how professional and reusable the design is"),
});
type Label = z.infer<typeof LabelSchema>;

const LABEL_SYSTEM = `You label poster and flyer designs for a template library used by small online sellers in Nigeria (fashion, beauty, food, gadgets, home, hair, events, services). Be concise and accurate.`;

async function labelWithGemini(thumb: Buffer): Promise<Label | null> {
  const { geminiAvailable, plannerProvider, pooledGeminiClient } = await import("../ai-keys");
  if ((await plannerProvider()) === "gpt" || !(await geminiAvailable())) return null; // GPT labels it instead (below)
  const client = pooledGeminiClient();
  const schema = z.toJSONSchema(LabelSchema) as Record<string, unknown>;
  delete schema.$schema;
  const interaction = await client.interactions.create({
    api_version: "v1beta", model: process.env.LIBRARY_LABEL_MODEL || "gemini-3.8-flash", store: false, system_instruction: LABEL_SYSTEM,
    input: [{ type: "text", text: "Label this design." }, { type: "image", data: thumb.toString("base64"), mime_type: "image/jpeg" }],
    response_format: { type: "text", mime_type: "application/json", schema },
  } as never) as { output_text?: string | null; steps?: { type?: string; content?: { type?: string; text?: string }[] }[] };
  let raw = interaction.output_text?.trim() || "";
  if (!raw) for (const s of interaction.steps ?? []) if (s.type === "model_output") for (const c of s.content ?? []) if (c.type === "text" && c.text) raw += c.text;
  const parsed = LabelSchema.safeParse(JSON.parse(raw.replace(/^```(json)?\s*/i, "").replace(/\s*```$/, "")));
  return parsed.success ? parsed.data : null;
}

/** AI labels for a design (Gemini on the preview; the main AI as a fallback). Null when no AI is available. */
export async function label(thumb: Buffer): Promise<Label | null> {
  try {
    const g = await labelWithGemini(thumb);
    if (g) return g;
  } catch (e) { console.warn("[library] gemini label failed", (e as Error).message); }
  return askJSON(LabelSchema, LABEL_SYSTEM, { text: "Label this design.", images: [`data:image/jpeg;base64,${thumb.toString("base64")}`] }, { effort: "low", maxTokens: 800, name: "poster_label" });
}

export function tagsFrom(l: Label): Tags {
  return {
    occasions: l.occasions.slice(0, 3), styles: l.styles.slice(0, 3), colors: l.colors.slice(0, 4).map((c) => c.toLowerCase().slice(0, 24)),
    words: l.words.slice(0, 120), description: l.description.slice(0, 200), hasPhotoSpot: l.hasPhotoSpot, quality: Math.max(1, Math.min(5, Math.round(l.quality))),
  };
}

/* ── Finding designs for a seller ── */

export type LibraryItem = { id: string; name: string; category: string; kind: "library" | "layered" | "signature"; occasions: string[]; styles: string[]; colors: string[]; description: string; preview: string };
type Row = { id: string; name: string; category: string; status: string; tags: string; uses: number; sourceImage?: unknown };

const SYNONYMS: Record<string, string[]> = {
  sale: ["sale", "discount", "off", "promo", "deal", "cheap", "slash", "clearance", "%"],
  new_arrival: ["new", "arrival", "arrived", "landed", "just", "fresh", "latest", "collection", "drop"],
  launch: ["launch", "opening", "open", "grand", "introducing", "coming"],
  restock: ["restock", "back", "available", "instock"],
  christmas: ["christmas", "xmas", "december", "festive"], valentine: ["valentine", "love", "february", "couple"],
  black_friday: ["black", "friday", "blackfriday"], easter: ["easter"], ramadan: ["ramadan", "eid", "sallah"],
  holiday: ["holiday", "season", "festive", "celebration"], event: ["event", "party", "show", "concert", "ticket", "date"],
  menu: ["menu", "food", "meal", "dish", "order", "chops", "rice", "cake"], giveaway: ["giveaway", "win", "free", "contest"],
  announcement: ["announce", "announcement", "notice", "update"],
  fashion: ["dress", "bag", "bags", "shoe", "shoes", "cloth", "clothes", "wear", "ankara", "gown", "shirt", "fashion", "jewelry", "watch"],
  beauty: ["skin", "skincare", "cream", "makeup", "lipstick", "perfume", "beauty", "glow", "serum", "soap"],
  food: ["food", "cake", "snack", "chops", "meal", "drink", "juice", "pastry", "rice", "kitchen"],
  gadgets: ["phone", "iphone", "laptop", "gadget", "charger", "earbuds", "airpods", "tech"],
  hair: ["hair", "wig", "wigs", "braids", "bundle", "lace"], home: ["home", "decor", "furniture", "bedding", "kitchen"],
  luxury: ["luxury", "premium", "exclusive", "classy", "gold"], cute: ["cute", "kids", "baby"],
};
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9%\s]/g, " ").split(/\s+/).filter((w) => w.length > 1 || w === "%");

/** How well a design matches the words (0 = not at all), plus a small bonus for quality and popularity. */
function score(r: Row, t: Tags, brief: string[], category: string | null) {
  const m = match(r, t, brief, category);
  return m + (t.quality - 3) * 0.8 + Math.min(r.uses, 20) * 0.05;
}
function match(r: Row, t: Tags, brief: string[], category: string | null) {
  const has = (key: string) => (SYNONYMS[key] ?? [key]).some((w) => brief.includes(w));
  let s = 0;
  if (category && r.category === category) s += 4;
  if (!category && has(r.category)) s += 4;
  for (const o of t.occasions) if (has(o)) s += 3;
  for (const st of t.styles) if (has(st)) s += 1.5;
  const hay = new Set(words(`${r.name} ${t.description} ${t.words} ${t.colors.join(" ")}`));
  for (const w of brief) if (w.length > 3 && hay.has(w)) s += 1;
  return s;
}

const toItem = (r: Row): LibraryItem => {
  const t = parseTags(r.tags);
  const kind = r.status === "library" ? "library" : "layered";
  return { id: r.id, name: r.name, category: r.category, kind, occasions: t.occasions, styles: t.styles, colors: t.colors, description: t.description, preview: kind === "library" ? `/api/poster/thumb/${r.id}` : `/api/poster?template=${r.id}&scale=0.5` };
};
const SELECT = { id: true, name: true, category: true, status: true, tags: true, uses: true } as const;
// Sellers see library originals (remade by the AI redesign). The old layered templates aren't offered any more.
const visible = (withLibrary: boolean) => (withLibrary ? { status: "library", tags: { not: "" } } : { id: "__none__" });

/** The 3 designs that best fit what the seller described. No AI: matching on the labels, so it's free. */
export async function topPicks(brief: string, category: string | null, n = 3, withLibrary = true): Promise<LibraryItem[]> {
  const rows = await db.posterTemplate.findMany({ where: visible(withLibrary), select: SELECT });
  const b = words(brief);
  // Only designs that fit this seller: their own kind of business, or general/sale designs that match their words.
  // A fashion seller never gets software posters; with nothing suitable, the Studio falls back to "Design 3 posters".
  const fits = (r: Row, t: Tags) => category
    ? r.category === category || ((r.category === "sale" || r.category === "general") && match(r, t, b, null) > 0)
    : match(r, t, b, null) > 0;
  const ranked = rows.flatMap((r) => { const t = parseTags(r.tags); return fits(r, t) ? [{ r, s: score(r, t, b, category) + Math.random() * 0.6 }] : []; }).sort((a, z2) => z2.s - a.s);
  return ranked.slice(0, n).map((x) => toItem(x.r));
}

/** Browse the whole library, newest first, with optional category and search words. */
export async function browse(o: { category?: string; q?: string; skip?: number; take?: number; withLibrary?: boolean }) {
  const take = Math.min(48, o.take ?? 24);
  const where = { AND: [visible(o.withLibrary ?? true), ...(o.category && (CATEGORIES as readonly string[]).includes(o.category) ? [{ category: o.category as Category }] : [])] };
  if (o.q?.trim()) {
    // Search ranks everything by the same matching as the top picks (the library is small enough to score in memory).
    const rows = await db.posterTemplate.findMany({ where, select: SELECT });
    const b = words(o.q);
    const ranked = rows.map((r) => { const t = parseTags(r.tags); return { r, m: match(r, t, b, null), s: score(r, t, b, null) }; }).filter((x) => x.m > 0).sort((a, z2) => z2.s - a.s);
    return { items: ranked.slice(o.skip ?? 0, (o.skip ?? 0) + take).map((x) => toItem(x.r)), total: ranked.length };
  }
  const [rows, total] = await Promise.all([
    db.posterTemplate.findMany({ where, select: SELECT, orderBy: [{ uses: "desc" }, { createdAt: "desc" }], skip: o.skip ?? 0, take }),
    db.posterTemplate.count({ where }),
  ]);
  return { items: rows.map(toItem), total };
}

/* ── Filling the library: what each kind of seller needs, and where to find it on Pinterest ── */

export const LIBRARY_TARGET = 50; // designs per kind of business before the library feels full
export const GAP_SEARCHES: { category: string; label: string; searches: string[] }[] = [
  { category: "fashion", label: "Fashion & bags", searches: ["ankara fashion flyer", "clothing sale flyer design", "bag vendor flyer", "shoe sale poster"] },
  { category: "beauty", label: "Beauty & skincare", searches: ["skincare product flyer", "makeup artist flyer", "perfume sale poster", "body cream flyer design"] },
  { category: "hair", label: "Hair & wigs", searches: ["wig vendor flyer", "hair business flyer", "braids salon flyer", "hair bundle sale poster"] },
  { category: "food", label: "Food & cakes", searches: ["small chops flyer", "food menu flyer design", "cake business flyer", "restaurant promo poster"] },
  { category: "gadgets", label: "Phones & gadgets", searches: ["phone sale flyer", "gadget store poster", "iphone promo flyer", "electronics sale flyer"] },
  { category: "home", label: "Home & furniture", searches: ["furniture sale flyer", "home decor promo poster", "interior design flyer"] },
  { category: "events", label: "Events", searches: ["event planner flyer", "party flyer design", "wedding vendor flyer"] },
  { category: "services", label: "Services", searches: ["cleaning service flyer", "delivery service flyer", "laundry service flyer", "photography business flyer"] },
  { category: "sale", label: "Sales & holidays", searches: ["black friday sale flyer", "christmas sale flyer", "new arrival flyer design", "valentine sale poster"] },
];
export const pinterestSearch = (q: string, kind: "boards" | "pins") => `https://www.pinterest.com/search/${kind}/?q=${encodeURIComponent(q)}`;
