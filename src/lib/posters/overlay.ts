import "server-only";
import sharp from "sharp";
import * as z from "zod/v4";
import { askJSON } from "../ai";
import { rgbToHex } from "./color";
import { CATEGORIES, FONT_IDS, normalizeDoc, ROLES, snapWeight, type Category, type FontId, type PosterDoc, type SizeKey } from "./schema";

/**
 * Overlay mode (licensed designs only): the original artwork stays pixel-for-pixel as the base layer.
 * One fast vision call finds the text blocks, logos and photo areas; then the real pixels decide
 * where the ink is, what colour the text is and what colour to cover it with. New text is drawn in
 * the same place, so only the information changes.
 */

const Found = z.object({
  name: z.string().describe("Short template name describing the look"),
  category: z.enum(CATEGORIES),
  texts: z.array(z.object({
    role: z.enum(ROLES).describe("business_name, product_name (main headline), price, old_price, offer (badges), cta (buttons), link, tagline (supporting line) or decoration (any other words)"),
    name: z.string().describe("Short label, e.g. 'Headline', 'Card 1 title'"),
    text: z.string().describe("Exact visible text, line breaks as \\n"),
    x: z.number(), y: z.number(), w: z.number(), h: z.number(),
    font: z.enum(FONT_IDS as [FontId, ...FontId[]]),
    weight: z.number().describe("300-900"),
    italic: z.boolean(),
    align: z.enum(["left", "center", "right"]),
    uppercase: z.boolean(),
    lines: z.number().describe("Number of lines"),
    angle: z.number().describe("Rotation of the text in degrees, clockwise positive; 0 if level"),
  })).describe("Every separate text block. Boxes in % of the image (x, y = top-left), hugging the letters tightly"),
  logos: z.array(z.object({ name: z.string(), x: z.number(), y: z.number(), w: z.number(), h: z.number() })).describe("Brand marks/logo icons (not text). Boxes in %"),
  photos: z.array(z.object({ name: z.string(), x: z.number(), y: z.number(), w: z.number(), h: z.number() })).describe("Main photo/product areas a seller might replace with their own photo. Boxes in %"),
});

const SYSTEM = `You map a finished poster image so its words and logo can be replaced while everything else stays exactly as it is.
List every separate block of text (each line group that belongs together), with a tight box around the letters in % of the image, the closest font from the list, weight, alignment and role.
Fonts: inter (neutral grotesk), space-grotesk, poppins (geometric round), montserrat (wide geometric), playfair-display (fashion serif), dm-serif-display, fraunces, bebas-neue (tall condensed caps), anton (heavy condensed), archivo-black (extra-bold wide), pacifico (script), caveat (handwritten).
List brand marks/logo icons separately (not their wordmark text, which is a text block with role business_name). List the main photo areas.
Precision of the boxes matters more than anything else.`;

type Img = { w: number; h: number; px: Buffer };
const at = (im: Img, x: number, y: number): [number, number, number] => { const i = (Math.min(im.h - 1, Math.max(0, y)) * im.w + Math.min(im.w - 1, Math.max(0, x))) * 3; return [im.px[i], im.px[i + 1], im.px[i + 2]]; };
const dist = (a: number[], b: number[]) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
function median(cs: [number, number, number][]): [number, number, number] {
  if (!cs.length) return [255, 255, 255];
  const m = (k: 0 | 1 | 2) => cs.map((c) => c[k]).sort((a, b) => a - b)[Math.floor(cs.length / 2)];
  return [m(0), m(1), m(2)];
}

type Region = { x0: number; y0: number; x1: number; y1: number };
type Ink = { box: Region; ink: string; top: string; bottom: string; busy: boolean };

/**
 * Inside a slightly enlarged box: sample the background along the edges (top and bottom rows give a
 * vertical gradient), mark pixels that differ from it as ink, and return the ink's tight bounds and colour.
 */
function measure(im: Img, r: Region): Ink | null {
  const row = (y: number) => { const out: [number, number, number][] = []; for (let x = r.x0; x <= r.x1; x += 2) out.push(at(im, x, y)); return out; };
  const col = (x: number) => { const out: [number, number, number][] = []; for (let y = r.y0; y <= r.y1; y += 2) out.push(at(im, x, y)); return out; };
  const topS = [...row(r.y0), ...row(r.y0 + 1)], botS = [...row(r.y1), ...row(r.y1 - 1)];
  const top = median(topS), bottom = median(botS);
  const edge = [...topS, ...botS, ...col(r.x0), ...col(r.x1)];
  const spread = edge.reduce((a, c) => a + dist(c, median(edge)), 0) / Math.max(1, edge.length);
  const T = 70;
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  const inkPx: [number, number, number][] = [];
  for (let y = r.y0; y <= r.y1; y++) {
    const t = (y - r.y0) / Math.max(1, r.y1 - r.y0);
    const bg = [top[0] + (bottom[0] - top[0]) * t, top[1] + (bottom[1] - top[1]) * t, top[2] + (bottom[2] - top[2]) * t];
    for (let x = r.x0; x <= r.x1; x++) {
      const p = at(im, x, y);
      const d = dist(p, bg);
      if (d > T) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (d > T * 1.6 && inkPx.length < 20000) inkPx.push(p); }
    }
  }
  if (x1 < 0) return null;
  return { box: { x0, y0, x1, y1 }, ink: rgbToHex(...median(inkPx.length ? inkPx : [[0, 0, 0]])), top: rgbToHex(...top), bottom: rgbToHex(...bottom), busy: spread > 28 };
}

const pct = (v: number, of: number) => Math.round((v / of) * 10000) / 100;

/**
 * Erases a box by blending its border pixels across it (row-wise and column-wise, shorter span weighted
 * more). Flat colours, gradients and plain cards come out clean; a box over a photo will look smudged.
 */
function erase(im: Img, r: Region) {
  const x0 = Math.max(1, r.x0), y0 = Math.max(1, r.y0), x1 = Math.min(im.w - 2, r.x1), y1 = Math.min(im.h - 2, r.y1);
  const strip = (pts: [number, number][]) => median(pts.map(([x, y]) => at(im, x, y)));
  const L: number[][] = [], R: number[][] = [], T: number[][] = [], B: number[][] = [];
  for (let y = y0; y <= y1; y++) { L.push(strip([[x0 - 1, y], [x0 - 2, y], [x0 - 3, y]])); R.push(strip([[x1 + 1, y], [x1 + 2, y], [x1 + 3, y]])); }
  for (let x = x0; x <= x1; x++) { T.push(strip([[x, y0 - 1], [x, y0 - 2], [x, y0 - 3]])); B.push(strip([[x, y1 + 1], [x, y1 + 2], [x, y1 + 3]])); }
  const W = x1 - x0 + 1, H = y1 - y0 + 1, wr = 1 / W, wc = 1 / H;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const tx = (x - x0 + 0.5) / W, ty = (y - y0 + 0.5) / H;
    const l = L[y - y0], rr = R[y - y0], t = T[x - x0], b = B[x - x0];
    const i = (y * im.w + x) * 3;
    for (let k = 0; k < 3; k++) {
      const row = l[k] + (rr[k] - l[k]) * tx, col = t[k] + (b[k] - t[k]) * ty;
      im.px[i + k] = Math.round((row * wr + col * wc) / (wr + wc));
    }
  }
}

export async function draftOverlay(image: Buffer, size: SizeKey): Promise<{ doc: PosterDoc; name: string; category: Category; notes: string[]; clean: Buffer } | null> {
  const meta = await sharp(image).metadata();
  const { data, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const im: Img = { w: info.width, h: info.height, px: Buffer.from(data) };
  const orig: Img = { w: info.width, h: info.height, px: data }; // measured on the untouched pixels
  const jpeg = await sharp(image).resize({ width: 1536, height: 1536, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
  const found = await askJSON(Found, SYSTEM, { text: `Map this poster (${meta.width}×${meta.height}).`, images: [`data:image/jpeg;base64,${jpeg.toString("base64")}`] }, { effort: "high", maxTokens: 12000, name: "poster_map" });
  if (!found) return null;

  const notes: string[] = [];
  const toRegion = (b: { x: number; y: number; w: number; h: number }, grow = 0.015): Region => {
    const gx = Math.round(im.w * grow), gy = Math.round(im.h * grow);
    return { x0: Math.max(0, Math.round((b.x / 100) * im.w) - gx), y0: Math.max(0, Math.round((b.y / 100) * im.h) - gy), x1: Math.min(im.w - 1, Math.round(((b.x + b.w) / 100) * im.w) + gx), y1: Math.min(im.h - 1, Math.round(((b.y + b.h) / 100) * im.h) + gy) };
  };
  const scale = 1080 / im.w; // pixel sizes on the 1080-wide canvas
  const layers: unknown[] = [{ type: "background", id: "bg", name: "Original artwork", fill: { kind: "source" } }];
  const erases: Region[] = [];
  const cover = (_id: string, _name: string, m: Ink, padPx: number) => { erases.push({ x0: m.box.x0 - padPx, y0: m.box.y0 - padPx, x1: m.box.x1 + padPx, y1: m.box.y1 + padPx }); };

  let n = 0;
  for (const lg of found.logos) {
    const m = measure(orig, toRegion(lg, 0.01));
    if (!m) continue;
    n++;
    cover(`cover-logo${n}`, `Cover · ${lg.name}`, m, Math.max(2, Math.round(im.w * 0.004)));
    layers.push({ type: "image", id: `logo${n}`, name: lg.name || "Logo", role: "logo", slot: "logo", x: pct(m.box.x0, im.w), y: pct(m.box.y0, im.h), w: pct(m.box.x1 - m.box.x0, im.w), h: pct(m.box.y1 - m.box.y0, im.h), fit: "contain", mask: "none", radius: 0 });
    if (m.busy) notes.push(`Logo "${lg.name}" sits on a busy background; check the cover.`);
  }
  for (const t of found.texts) {
    const m = measure(orig, toRegion(t));
    if (!m) { notes.push(`Couldn't find the ink for "${t.text.slice(0, 30)}"; left as is.`); continue; }
    n++;
    const lines = Math.max(1, Math.round(t.lines) || t.text.split("\n").length);
    // Undo the rotation: the ink bounds of a tilted line are wider and taller than the line itself.
    const a = Math.abs(t.angle) > 1.5 && Math.abs(t.angle) < 30 ? (t.angle * Math.PI) / 180 : 0;
    const bw = m.box.x1 - m.box.x0 + 1, bh = m.box.y1 - m.box.y0 + 1, c = Math.cos(Math.abs(a)), sn = Math.sin(Math.abs(a)), det = c * c - sn * sn;
    const tw = a ? Math.max(bw * 0.5, (bw * c - bh * sn) / det) : bw, th = a ? Math.max(4, (bh * c - bw * sn) / det) : bh;
    const inkH = th * scale;
    const caps = t.uppercase || !/[a-z]/.test(t.text);
    const glyph = (caps ? 0.72 : /[bdfhklt]/.test(t.text) ? 0.76 : 0.55) + (!caps && /[gjpqy]/.test(t.text) ? 0.2 : 0);
    const lh = 1.12;
    const fontSize = Math.round(inkH / ((lines - 1) * lh + glyph));
    const pad = Math.max(2, Math.round((m.box.y1 - m.box.y0) * 0.08));
    cover(`cover-${n}`, `Cover · ${t.name}`, m, pad);
    const font = t.font;
    layers.push({
      type: "text", id: `t${n}`, name: t.name, role: t.role, text: t.text, font, weight: snapWeight(font, t.weight), italic: t.italic,
      size: fontSize, color: m.ink, align: t.align, vAlign: "middle", lineHeight: lh, letterSpacing: 0, uppercase: false,
      maxLines: lines, autoFit: true, bg: "", radius: 0, pad: 0,
      rotate: a ? t.angle : 0,
      x: pct((m.box.x0 + m.box.x1) / 2 - tw / 2 - pad, im.w), y: pct((m.box.y0 + m.box.y1) / 2 - th / 2 - pad, im.h), w: pct(tw + pad * 2, im.w), h: pct(th + pad * 2, im.h),
    });
    if (m.busy) notes.push(`"${t.text.slice(0, 30)}" sits on a busy background; check the cover.`);
  }
  found.photos.forEach((p, i) => layers.push({ type: "image", id: `photo${i + 1}`, name: `${p.name || "Photo"} (hidden until a seller swaps it)`, role: "product_photo", slot: "product_photo", index: i, x: p.x, y: p.y, w: p.w, h: p.h, fit: "cover", mask: "rounded", radius: 24, hidden: true }));
  for (const r of erases) erase(im, r);
  const clean = await sharp(im.px, { raw: { width: im.w, height: im.h, channels: 3 } }).png({ compressionLevel: 8 }).toBuffer();
  return { doc: normalizeDoc({ v: 1, size, palette: [], layers }), name: found.name.slice(0, 60), category: found.category, notes, clean };
}
