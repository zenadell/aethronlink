import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import * as z from "zod/v4";
import { askJSON } from "../ai";
import { db } from "../db";
import { renderPoster } from "./render";
import { newId, SIZES, type PatchLayer, type PosterDoc, type SizeKey } from "./schema";

/**
 * Repaint: the image model changes pixels the engine can't (drawn lettering, things inside photos,
 * new illustrated elements) under three rules that keep posters stable no matter how often they're edited:
 *
 * 1. Edit from source: the base is always a fresh render of the poster recipe with every live text layer
 *    removed. The model never sees, or re-edits, its own previous whole-poster output.
 * 2. Masked: only a crop around the target goes to the model; the result comes back as a patch with
 *    soft edges that is drawn inside that box only. Everything outside is untouched by construction,
 *    and exact text (prices, names, links) is still drawn by the engine on top.
 * 3. Verified: lettering is read back and must spell the requested words, else one retry, else nothing.
 */

export const repaintOn = () => !!process.env.GEMINI_API_KEY;
/**
 * Lettering needs the stronger text model (tested: Lite misspelled "SALES" as "SAOLES"; Nano Banana 2 got it
 * right with the crown and ring kept). Pixel edits are fine on the cheaper Lite model.
 */
const PIXELS_MODEL = () => process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-lite-image";
/**
 * Lettering attempts, in order. Tested on a drawn headline (KNOW YOUR WORTH → Knotfy YOUR SALES): Lite and
 * Nano Banana 2 kept bending SALES into WOLES/WORES around the ring-O; Nano Banana Pro got it right. Comma-separated override.
 */
const LETTERING_MODELS = () => (process.env.GEMINI_LETTERING_MODELS || "gemini-3-pro-image,gemini-3-pro-image,gemini-3.1-flash-image").split(",").map((m) => m.trim()).filter(Boolean);
export const REPAINT_COST = 5; // AI actions per repaint (on top of the edit itself)

export type RepaintJob = {
  kind: "pixels" | "lettering";
  x: number; y: number; w: number; h: number; // % of the canvas
  instruction: string;
  oldText?: string;
  newText?: string;
  layers?: string[]; // lettering: the text layers this repaint replaces (hidden afterwards)
};

type Box = { x: number; y: number; w: number; h: number };
const overlapRatio = (a: Box, b: Box) => {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return (ix * iy) / Math.max(1e-6, Math.min(a.w * a.h, b.w * b.h));
};

async function gemini(image: Buffer, prompt: string, model: string): Promise<Buffer | null> {
  try {
    const api = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
    const res = await fetch(`${api}/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ inline_data: { mime_type: "image/png", data: image.toString("base64") } }, { text: prompt }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"], temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) { console.warn("[repaint] gemini", res.status, (await res.text()).slice(0, 300)); return null; }
    const json = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { data: string }; inline_data?: { data: string } }[] } }[] };
    const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
    const data = part?.inlineData?.data ?? part?.inline_data?.data;
    return data ? Buffer.from(data, "base64") : null;
  } catch (e) {
    console.warn("[repaint] gemini failed", e);
    return null;
  }
}

/**
 * Quality gate for repainted lettering. Passes only when every requested word is there, spelled exactly,
 * no other words appear (the base around lettering is a clean plate, so there should be none), and the
 * lettering is clean: no doubled, overlapping or ghost letters.
 */
async function letteringPasses(png: Buffer, expected: string) {
  const out = await askJSON(z.object({
    text: z.string().describe("Every word visible, exactly as written, including partial or faint words"),
    clean: z.boolean().describe("true only if every letter is crisp and whole, with no doubled, overlapping, ghost or leftover letters"),
    issue: z.string().describe("If not clean, what is wrong, briefly; else ''"),
  }), "You inspect lettering in images. Read text exactly as written; never correct spelling. Be strict about leftover or overlapping letters.",
  { text: "What text does this image show, and is the lettering clean?", images: [`data:image/jpeg;base64,${(await sharp(png).resize({ width: 1024, withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer()).toString("base64")}`] },
  { effort: "low", maxTokens: 2500 }); // reasoning models spend output tokens thinking: a small budget returns nothing
  if (!out) { console.warn("[repaint] lettering check: could not read the result"); return false; }
  const words = (t: string) => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const pool = words(out.text);
  const allThere = words(expected).every((w) => { const i = pool.indexOf(w); if (i < 0) return false; pool.splice(i, 1); return true; });
  const ok = allThere && pool.length === 0 && out.clean;
  if (!ok) console.warn("[repaint] lettering check failed", JSON.stringify({ expected, read: out.text, extra: pool, clean: out.clean, issue: out.issue }));
  return ok;
}

function promptFor(job: RepaintJob) {
  if (job.kind === "lettering") {
    return `This is a crop of a poster with stylised lettering that reads "${job.oldText ?? ""}". Replace that lettering with exactly "${job.newText}" ` +
      `(same spelling, letter case and punctuation as given). Spelled letter by letter: ${(job.newText ?? "").split(/\s+/).filter(Boolean).map((w) => w.split("").join("-")).join(" / ")}. ` +
      `Every letter must be a real, readable letter: decorations may sit on or around letters but must never replace one. Keep the same lettering style: letter shapes, weight, colours, decorations such as crowns, rings or outlines, ` +
      `size, alignment and position. Keep the background exactly as it is. Add no other text.`;
  }
  return `Edit this image. Make only this change: ${job.instruction}. Keep everything else exactly as it is: composition, framing, perspective, colours, lighting, ` +
    `textures and edges. Do not add any text, letters, logos or watermarks. Return the edited image with the same framing.`;
}

/**
 * Runs one repaint against the poster recipe and returns the new document (with the patch layer added,
 * replaced patches and lettering layers removed/hidden) or an explanation of why nothing changed.
 */
export async function runRepaint(userId: string, doc: PosterDoc, size: SizeKey, input: RepaintJob): Promise<{ ok: true; doc: PosterDoc; cached: boolean } | { ok: false; reason: string }> {
  if (!repaintOn()) return { ok: false, reason: "Repainting isn't switched on yet." };
  let job = input;
  // Lettering: the area comes from the exact boxes of the lettering layers (plus a small margin), not the model's guess.
  const targets = job.kind === "lettering" ? doc.layers.filter((l) => l.type === "text" && l.lettering && (job.layers ?? []).includes(l.id)) : [];
  if (job.kind === "lettering" && !targets.length) return { ok: false, reason: "There's no drawn lettering on this design to restyle." };
  if (targets.length) {
    const x0 = Math.min(...targets.map((l) => l.x)) - 1.5, y0 = Math.min(...targets.map((l) => l.y)) - 1.5;
    const x1 = Math.max(...targets.map((l) => l.x + l.w)) + 1.5, y1 = Math.max(...targets.map((l) => l.y + l.h)) + 1.5;
    job = { ...job, x: x0, y: y0, w: x1 - x0, h: y1 - y0, layers: targets.map((l) => l.id) };
  }
  const region: Box = { x: Math.max(0, job.x), y: Math.max(0, job.y), w: Math.min(100 - Math.max(0, job.x), job.w), h: Math.min(100 - Math.max(0, job.y), job.h) };
  if (region.w < 1 || region.h < 1) return { ok: false, reason: "That area is too small to repaint." };

  // Earlier patches this one fully replaces are dropped (and left out of the base).
  const replaced = new Set(doc.layers.filter((l) => l.type === "patch" && l.kind === job.kind && overlapRatio(l, region) > 0.7).map((l) => l.id));
  const baseDoc: PosterDoc = { ...doc, layers: doc.layers.filter((l) => !replaced.has(l.id)).map((l) => (l.type === "text" ? { ...l, hidden: true } : l)) };
  // Rule 1: the base is a fresh render of the recipe, with every live word removed (the clean plate).
  const W = SIZES[size].w, H = SIZES[size].h;
  let base = Buffer.from(await (await renderPoster(baseDoc, { size, scale: 1 })).arrayBuffer());
  if (job.kind === "lettering" && doc.source) {
    // The model needs to see the original drawn lettering it restyles, but only that: the uploaded artwork is
    // pasted back inside the lettering layers' own boxes, so no other old words can appear anywhere in the crop.
    const original = Buffer.from(await (await renderPoster(baseDoc, { size, scale: 1, original: true })).arrayBuffer());
    const mask = Buffer.alloc(W * H, 0);
    const paint = (l: Box, v: number) => {
      const x0 = Math.max(0, Math.round((l.x / 100) * W)), x1 = Math.min(W, Math.round(((l.x + l.w) / 100) * W));
      for (let y = Math.max(0, Math.round((l.y / 100) * H)); y < Math.min(H, Math.round(((l.y + l.h) / 100) * H)); y++) mask.fill(v, y * W + x0, y * W + x1);
    };
    targets.forEach((l) => paint(l, 255));
    doc.layers.forEach((l) => { if (l.type === "text" && !l.lettering && !l.hidden) paint(l, 0); }); // never other words
    // Two steps on purpose: sharp runs removeAlpha after joinChannel in one pipeline, which would drop the mask.
    const originalRgb = await sharp(original).removeAlpha().png().toBuffer();
    const originalMasked = await sharp(originalRgb).joinChannel(mask, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
    base = await sharp(base).composite([{ input: originalMasked, left: 0, top: 0 }]).png().toBuffer();
  }
  const px = { x: Math.round((region.x / 100) * W), y: Math.round((region.y / 100) * H), w: Math.round((region.w / 100) * W), h: Math.round((region.h / 100) * H) };
  // Generous context for pixel edits (the whole object must sit well inside the crop); tighter for lettering.
  const pad = Math.max(24, Math.round(Math.max(px.w, px.h) * (job.kind === "pixels" ? 0.2 : 0.1)));
  const crop = { left: Math.max(0, px.x - pad), top: Math.max(0, px.y - pad) } as { left: number; top: number; width: number; height: number };
  crop.width = Math.min(W, px.x + px.w + pad) - crop.left;
  crop.height = Math.min(H, px.y + px.h + pad) - crop.top;
  const cropPng = await sharp(base).extract(crop).png().toBuffer();
  if (process.env.POSTER_DEBUG_DIR) await import("node:fs/promises").then((fs) => fs.writeFile(`${process.env.POSTER_DEBUG_DIR}/${Date.now()}-${job.kind}-BASE.png`, cropPng)).catch(() => null);
  const prompt = promptFor(job);
  const key = createHash("sha256").update(cropPng).update(`${job.kind === "lettering" ? LETTERING_MODELS().join(",") : PIXELS_MODEL()}|${job.kind}|${prompt}`).digest("hex");

  // Never pay twice for the same repaint.
  let patch = await db.posterPatch.findFirst({ where: { key }, select: { id: true } });
  const cached = !!patch;
  if (!patch) {
    const send = await sharp(cropPng).resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true }).png().toBuffer();
    let result: Buffer | null = null;
    let answered = false;
    const models = job.kind === "lettering" ? LETTERING_MODELS() : [PIXELS_MODEL(), PIXELS_MODEL()];
    for (let attempt = 0; attempt < models.length && !result; attempt++) {
      const out = await gemini(send, prompt, models[attempt]);
      if (!out) continue;
      answered = true;
      const fitted = await sharp(out).resize(crop.width, crop.height, { fit: "fill" }).removeAlpha().png().toBuffer();
      if (process.env.POSTER_DEBUG_DIR) await import("node:fs/promises").then((fs) => fs.writeFile(`${process.env.POSTER_DEBUG_DIR}/${Date.now()}-${job.kind}.png`, fitted)).catch(() => null);
      // Rule 3: lettering must read back exactly.
      if (job.kind === "lettering" && job.newText && !(await letteringPasses(fitted, job.newText))) continue;
      result = fitted;
    }
    if (!result) {
      return { ok: false, reason: !answered ? "The image model didn't respond, so the poster stayed as it was. Nothing was charged; try again in a moment."
        : job.kind === "lettering" ? "The new lettering didn't come out spelled right, so I kept the clean version. Nothing was charged." : "The image model couldn't make that change cleanly, so nothing was changed. Nothing was charged." };
    }
    // Rule 2: soft-edged mask: solid over the target, fading to nothing at the crop edge.
    const inner = { x: px.x - crop.left, y: px.y - crop.top, w: px.w, h: px.h };
    const feather = Math.max(4, Math.round(pad * 0.45));
    const solid = Buffer.alloc(crop.width * crop.height, 0);
    const grow = Math.round((pad - feather) / 2);
    for (let y = Math.max(0, inner.y - grow); y < Math.min(crop.height, inner.y + inner.h + grow); y++) solid.fill(255, y * crop.width + Math.max(0, inner.x - grow), y * crop.width + Math.min(crop.width, inner.x + inner.w + grow));
    // extractChannel: sharp widens a blurred 1-channel image to 3 channels, which would misalign the mask rows.
    const mask = await sharp(solid, { raw: { width: crop.width, height: crop.height, channels: 1 } }).blur(feather / 2).extractChannel(0).raw().toBuffer();
    const rgba = await sharp(result).joinChannel(mask, { raw: { width: crop.width, height: crop.height, channels: 1 } }).png().toBuffer();
    patch = await db.posterPatch.create({ data: { userId, key, kind: job.kind, prompt: (job.newText ?? job.instruction).slice(0, 300), provider: "gemini", data: new Uint8Array(rgba) }, select: { id: true } });
  }

  const layer: PatchLayer = {
    type: "patch", id: newId("r"), name: job.kind === "lettering" ? `Lettering: ${job.newText ?? ""}`.slice(0, 60) : `Repaint: ${job.instruction}`.slice(0, 60),
    role: "decoration", patch: patch.id, kind: job.kind, prompt: (job.newText ?? job.instruction).slice(0, 300),
    x: (crop.left / W) * 100, y: (crop.top / H) * 100, w: (crop.width / W) * 100, h: (crop.height / H) * 100, rotate: 0, opacity: 1, hidden: false,
  };
  const hide = new Set(job.kind === "lettering" ? job.layers ?? [] : []);
  const layers = doc.layers.filter((l) => !replaced.has(l.id)).map((l) => (hide.has(l.id) ? { ...l, hidden: true } : l));
  // Patches sit under the exact text: insert before the first text layer.
  const at = layers.findIndex((l) => l.type === "text");
  layers.splice(at < 0 ? layers.length : at, 0, layer);
  return { ok: true, doc: { ...doc, layers }, cached };
}

/** Repaints a seller made this calendar month (cache hits are free and not counted). */
export async function repaintsThisMonth(userId: string) {
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
  return db.posterPatch.count({ where: { userId, createdAt: { gte: start } } });
}
