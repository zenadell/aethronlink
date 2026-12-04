import "server-only";
import sharp, { type Sharp } from "sharp";
import { parse, type Font, type Glyph, type Path } from "opentype.js";
import { SIZES, type SizeKey } from "./schema";

/**
 * Text swap for finished posters (Pinterest-style designs Knotfy uses for its own ads).
 *
 * The poster-tools service measures every line from the pixels (OCR box, angle, ink box, Google Font
 * family + weight, colours) and gives a LaMa clean plate with the words erased. This file draws new
 * words in their place, and nothing else:
 * - Every pixel outside an edited line is the original upload. Lines that are not edited are never
 *   redrawn, so they stay exactly as designed.
 * - Each edited line is calibrated on its own original words first: the matched font is laid out with
 *   real glyph outlines (opentype.js, kerning on) and its size, letter-spacing and baseline are solved
 *   so the original words would land on the measured ink box exactly. The new words use that same
 *   size, spacing and baseline, so they sit where the designer's text sat.
 * - New words that are longer than the space the design gives them shrink to fit (never overflow),
 *   measured against the clean plate so they don't run into a photo, a shape or another line.
 */

export type SwapWord = { color: string };
export type SwapLine = {
  id: string;
  /** The words on the original poster (OCR). */
  text: string;
  /** Rotation in degrees, clockwise. */
  angle: number;
  /** Ink centre and size, in source pixels, in the line's own (unrotated) frame. */
  cx: number; cy: number; inkW: number; inkH: number;
  quad: number[][];
  /** Matched Google Font (null when no font fits: drawn lettering). */
  family: string | null; weight: number; score: number;
  /** Pipeline's own fit, used when the OCR words are too unreliable to calibrate on. */
  size: number; tracking: number;
  ink: string; top: string; bottom: string;
  /** Text sitting on its own coloured tag/pill. */
  tag?: string | null;
  /** Colour per word when the designer used more than one in a line. */
  words?: SwapWord[] | null;
  caps: boolean;
  align: "left" | "center" | "right";
  /** How far the new words may reach, in source pixels (clean-plate free space, other lines, margins). */
  minX: number; maxX: number;
  /** For centred text: the centre to keep. */
  anchorX: number;
};
export type SwapData = { v: 1; w: number; h: number; lines: SwapLine[]; notes: string[]; timing?: number };
export type Fit = "fit" | "fill";
export type OutSize = SizeKey | "original";

/* ── Fonts ── */
const fontCache = new Map<string, Promise<Font | null>>();
async function fetchTtf(family: string, weight: number): Promise<ArrayBuffer | null> {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@${weight}`, { headers: { "User-Agent": "curl/8" }, next: { revalidate: 604800 } })).text();
  const url = css.match(/url\((https:\/\/[^)]+\.ttf)\)/)?.[1];
  if (!url) return null;
  return (await fetch(url, { next: { revalidate: 604800 } })).arrayBuffer();
}
export function swapFont(family: string, weight: number): Promise<Font | null> {
  const key = `${family}|${weight}`;
  if (!fontCache.has(key)) {
    fontCache.set(key, (async () => {
      try { const b = await fetchTtf(family, weight); return b ? parse(b) : null; } catch (e) { console.warn("[swap] font", key, e); fontCache.delete(key); return null; }
    })());
  }
  return fontCache.get(key)!;
}

/* ── Pixels ── */
type Raw = { w: number; h: number; px: Buffer };
async function raw(img: Buffer, w?: number, h?: number): Promise<Raw> {
  let s = sharp(img).removeAlpha().toColourspace("srgb");
  if (w && h) s = s.resize(w, h, { fit: "fill", kernel: "lanczos3" });
  const { data, info } = await s.raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, px: data };
}
const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const cdist = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

/* ── From the service's result to swap data (done once, at upload) ── */
type ToolsLine = {
  text: string; quad: number[][]; angle: number; ink?: string; tag?: string; center?: [number, number]; inkW?: number; inkH?: number; skip?: boolean;
  box?: [number, number, number, number]; words?: SwapWord[];
  typo?: { family: string; weight: number; size: number; tracking: number; score: number; top: string; bottom: string } | null;
};
export type ToolsResult = { w: number; h: number; clean: string; lines: ToolsLine[]; timing?: { total?: number } };

/**
 * Turns the measured lines into swap lines: works out each line's alignment and how far new words may
 * reach, by looking at the clean plate (edges = something drawn there) and the other lines.
 */
export async function swapFromTools(r: ToolsResult): Promise<{ data: SwapData; clean: Buffer }> {
  const clean = Buffer.from(r.clean, "base64");
  const im = await raw(clean, r.w, r.h);
  const W = im.w, H = im.h;
  const S = 1080 / W;
  const lines: SwapLine[] = [];
  const notes: string[] = [];
  let n = 0;
  for (const ln of r.lines) {
    if (ln.skip || !ln.center || !ln.inkW || !ln.inkH) continue;
    n++;
    // Exact ink box (rotated frame, relative to the centre) when the service gives it.
    let cx = ln.center[0], cy = ln.center[1], inkW = ln.inkW, inkH = ln.inkH;
    if (ln.box) {
      const [x0, y0, x1, y1] = ln.box, a = (ln.angle * Math.PI) / 180;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      cx += mx * Math.cos(a) - my * Math.sin(a); cy += mx * Math.sin(a) + my * Math.cos(a);
      inkW = x1 - x0; inkH = y1 - y0;
    }
    const t = ln.typo;
    const ink = ln.ink ?? t?.top ?? "#111111";
    lines.push({
      id: `l${n}`, text: ln.text.trim(), angle: Math.abs(ln.angle) <= 0.8 ? 0 : ln.angle, cx, cy, inkW, inkH, quad: ln.quad,
      family: t?.family ?? null, weight: t?.weight ?? 600, score: t?.score ?? 0, size: t ? t.size / S : inkH / 0.72, tracking: t?.tracking ?? 0,
      ink, top: t?.top ?? ink, bottom: t?.bottom ?? ink, tag: ln.tag ?? null, words: ln.words?.length ? ln.words : null,
      caps: !/[a-z]/.test(ln.text) && /[A-Z]/.test(ln.text), align: "left", minX: 0, maxX: W, anchorX: cx,
    });
    if (t && t.score < 0.6 && !ln.tag) notes.push(`"${ln.text.slice(0, 30)}" looks like drawn lettering: the closest font is ${t.family} (${Math.round(t.score * 100)}% match). Keep its words, or check the preview closely.`);
  }
  // Brightness edges on the clean plate: anything drawn (a photo, a shape, a frame) stops new words.
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = im.px[i * 3] * 0.299 + im.px[i * 3 + 1] * 0.587 + im.px[i * 3 + 2] * 0.114;
  const edgeCol = (x: number, y0: number, y1: number) => {
    let m = 0;
    for (let y = Math.max(1, y0); y <= Math.min(H - 2, y1); y++) {
      const i = y * W + x;
      const d = Math.abs(lum[i + 1] - lum[i - 1]) + Math.abs(lum[i + W] - lum[i - W]) * 0.5;
      if (d > m) m = d;
    }
    return m;
  };
  for (const l of lines) {
    const left = l.cx - l.inkW / 2, right = l.cx + l.inkW / 2;
    const margin = Math.max(W * 0.045, Math.min(left, W - right) * 0.999);
    if (Math.abs(l.angle) > 3) {
      l.minX = left - l.inkW * 0.08; l.maxX = right + l.inkW * 0.08; l.align = "center"; l.anchorX = l.cx;
      continue;
    }
    const y0 = Math.round(l.cy - l.inkH * 0.6), y1 = Math.round(l.cy + l.inkH * 0.6);
    const others = lines.filter((o) => o !== l && Math.abs(o.cy - l.cy) < (o.inkH + l.inkH) / 2 * 1.1);
    const blocked = (x: number) => edgeCol(x, y0, y1) > 22 || others.some((o) => x >= o.cx - o.inkW / 2 - 2 && x <= o.cx + o.inkW / 2 + 2);
    const gap = l.inkH * 0.45;
    let R = Math.min(W - 2, Math.round(right + 2)); while (R < W - 2 && !blocked(R)) R++;
    let L = Math.max(1, Math.round(left - 2)); while (L > 1 && !blocked(L)) L--;
    const boundR = R < W - 2, boundL = L > 1;
    const gapL = left - L, gapR = R - right;
    // Text centred inside a button, card or tag: keep it centred there.
    // Lines of the same block (a few line-heights apart) that share an edge show how the block is set.
    const block = lines.filter((o) => o !== l && !o.tag && Math.abs(o.angle - l.angle) < 1 && Math.abs(o.cy - l.cy) < (o.inkH + l.inkH) * 2.5);
    const sharesLeft = block.some((o) => Math.abs(o.cx - o.inkW / 2 - left) < W * 0.012 && Math.abs(o.cx - l.cx) > W * 0.01);
    const sharesRight = block.some((o) => Math.abs(o.cx + o.inkW / 2 - right) < W * 0.012 && Math.abs(o.cx - l.cx) > W * 0.01);
    // (A left- or right-set block is never "centred in a box", whatever happens to sit either side of it.)
    const inBox = !sharesLeft && !sharesRight && boundL && boundR && gapL < l.inkH * 4 && gapR < l.inkH * 4 && Math.abs(gapL - gapR) < (gapL + gapR) * 0.25 + 3;
    const canvasCentre = Math.abs(l.cx - W / 2) < W * 0.02;
    if (l.tag || inBox) {
      l.align = "center"; l.anchorX = l.tag ? l.cx : (L + R) / 2;
      const pad = Math.min(gapL, gapR) * 0.7;
      l.minX = L + pad; l.maxX = R - pad;
    } else {
      l.align = canvasCentre && !sharesLeft ? "center" : sharesLeft ? "left" : sharesRight ? "right" : W - right < left * 0.7 ? "right" : "left";
      l.anchorX = l.align === "center" ? l.cx : l.align === "left" ? left : right;
      l.minX = Math.max(margin, boundL ? L + gap : 0);
      l.maxX = Math.min(W - margin, boundR ? R - gap : W);
      // Never smaller than the original line: it fitted there.
      l.minX = Math.min(l.minX, left); l.maxX = Math.max(l.maxX, right);
    }
  }
  return { data: { v: 1, w: W, h: H, lines, notes, timing: r.timing?.total }, clean };
}

/* ── Layout of one line ── */
type Placed = { d: string; x1: number; y1: number; x2: number; y2: number; shrunk: number; fill: string; gradient?: [string, string]; runs?: { d: string; color: string }[] };

const CASE = (l: SwapLine, s: string) => (l.caps ? s.toUpperCase() : s);
const glyphCount = (s: string) => [...s].length;

/**
 * Lays out one line with real glyph outlines: cmap glyphs, pair kerning, letter-spacing (em). No GSUB
 * substitutions (opentype.js can't run some fonts' lookups, and the font match was measured without them).
 */
/** SVG path data from glyph commands. (opentype.js 2.0's own formatter prints some values, e.g.
 * 565.0000000000001, as NaN, which makes the whole line vanish.) */
const pathData = (p: Path) => {
  const f = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : "0");
  return p.commands.map((c) => c.type === "M" || c.type === "L" ? `${c.type}${f(c.x)} ${f(c.y)}`
    : c.type === "Q" ? `Q${f(c.x1)} ${f(c.y1)} ${f(c.x)} ${f(c.y)}`
      : c.type === "C" ? `C${f(c.x1)} ${f(c.y1)} ${f(c.x2)} ${f(c.y2)} ${f(c.x)} ${f(c.y)}` : "Z").join("");
};
type Laid = { d: string; x1: number; y1: number; x2: number; y2: number; advance: number };
function lay(font: Font, text: string, x: number, y: number, size: number, track: number): Laid {
  const scale = size / font.unitsPerEm;
  const glyphs: Glyph[] = [...text].map((ch) => font.charToGlyph(ch));
  let pen = x, d = "", x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  glyphs.forEach((g, i) => {
    const p = g.getPath(pen, y, size);
    const b = p.getBoundingBox();
    if (b.x2 > b.x1 || b.y2 > b.y1) { x1 = Math.min(x1, b.x1); y1 = Math.min(y1, b.y1); x2 = Math.max(x2, b.x2); y2 = Math.max(y2, b.y2); d += pathData(p); }
    pen += (g.advanceWidth ?? 0) * scale;
    if (i < glyphs.length - 1) { let k = 0; try { k = font.getKerningValue(g, glyphs[i + 1]); } catch { k = 0; } pen += k * scale + track * size; }
  });
  if (x1 === Infinity) { x1 = x2 = x; y1 = y2 = y; }
  return { d, x1, y1, x2, y2, advance: pen - x };
}

/** Size (px), letter-spacing (em) and origin of the original words, solved from the measured ink box. */
function calibrate(font: Font, l: SwapLine, refit = false) {
  const ref = l.text;
  const b = lay(font, ref, 0, 0, 1000, 0);
  const h0 = (b.y2 - b.y1) / 1000, w0 = (b.x2 - b.x1) / 1000, n = glyphCount(ref);
  let size = h0 > 0 ? l.inkH / h0 : l.size;
  let track = n > 1 ? (l.inkW - w0 * size) / (size * (n - 1)) : 0;
  // OCR misreads (a stylised letter read wrong) would make a nonsense fit: then use the service's own.
  // (A font the admin chose is always fitted to the ink box: the service's size was for another font.)
  const trusted = h0 > 0 && (refit ? track > -0.25 && track < 0.8 : Math.abs(size - l.size) / l.size < 0.18 && track > -0.2 && track < 0.6);
  if (refit && !trusted) track = Math.max(-0.1, Math.min(0.4, track));
  if (!trusted && !refit) { size = l.size; track = l.tracking; }
  const bb = lay(font, ref, 0, 0, size, track);
  // Origin (pen start, baseline) that puts the original ink box where it was measured.
  const ox = l.cx - l.inkW / 2 - bb.x1 - (trusted ? 0 : ((l.inkW - (bb.x2 - bb.x1)) / 2));
  const baseline = l.cy - (bb.y1 + bb.y2) / 2;
  const capH = (font.tables.os2?.sCapHeight || font.unitsPerEm * 0.7) / font.unitsPerEm;
  return { size, track, ox, baseline, capH, trusted };
}

function place(font: Font, l: SwapLine, text: string, k: number, ox0: number, oy0: number, refit = false): Placed | null {
  const words = CASE(l, text).replace(/\s+/g, " ").trim();
  if (!words) return null;
  const c = calibrate(font, l, refit);
  let size = c.size;
  let bb = lay(font, words, 0, 0, size, c.track);
  const room = l.align === "left" ? l.maxX - (c.ox + bb.x1) : l.align === "right" ? (l.cx + l.inkW / 2) - l.minX : 2 * Math.min(l.anchorX - l.minX, l.maxX - l.anchorX);
  let shrunk = 1;
  if (bb.x2 - bb.x1 > room) {
    shrunk = Math.max(0.45, room / (bb.x2 - bb.x1));
    size *= shrunk;
    bb = lay(font, words, 0, 0, size, c.track);
  }
  // Same baseline; when shrunk, keep the middle of the capital letters where it was.
  const baseline = c.baseline - (c.capH * c.size - c.capH * size) / 2;
  const x = l.align === "left" ? c.ox + (c.ox + bb.x1 < l.minX ? l.minX - (c.ox + bb.x1) : 0)
    : l.align === "right" ? l.cx + l.inkW / 2 - bb.x2
      : l.anchorX - (bb.x1 + bb.x2) / 2;
  // Into output pixels.
  const X = ox0 + x * k, Y = oy0 + baseline * k, px = size * k;
  const pb = lay(font, words, X, Y, px, c.track);
  const out: Placed = { d: pb.d, x1: pb.x1, y1: pb.y1, x2: pb.x2, y2: pb.y2, shrunk, fill: l.ink };
  const gradient = !l.tag && cdist(l.top, l.bottom) > 28;
  if (gradient) out.gradient = [l.top, l.bottom];
  if (l.tag) out.fill = l.ink;
  // More than one colour in the original line: colour the new words in the same order.
  if (l.words && l.words.length > 1 && new Set(l.words.map((w) => w.color)).size > 1) {
    const parts = words.split(" ");
    let pen = X;
    const runs: { d: string; color: string }[] = [];
    parts.forEach((w, i) => {
      const color = l.words![Math.min(i, l.words!.length - 1)].color;
      const piece = i < parts.length - 1 ? `${w} ` : w;
      const r = lay(font, piece, pen, Y, px, c.track);
      runs.push({ d: r.d, color });
      pen += r.advance + c.track * px;
    });
    out.runs = runs;
  }
  return out;
}

/* ── The whole poster ── */
const DIFF = 9; // channel difference that counts as "changed by the clean plate"

/** The original upload, with the clean plate brought in only where an edited line's words were. */
function erased(orig: Raw, clean: Raw, data: SwapData, ids: Set<string>): Buffer {
  const { w: W, h: H } = orig;
  const mask = new Uint8Array(W * H);
  // Lines that keep their words are never touched (their own quad, not a box around it), unless that spot
  // is also inside an edited line's quad: then the edited line's old letters must go.
  const keep = new Uint8Array(W * H);
  const inQuad = (q: number[][], x: number, y: number) => {
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = q[i], [bx, by] = q[(i + 1) % 4];
      const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (c !== 0) { if (sign === 0) sign = Math.sign(c); else if (Math.sign(c) !== sign) return false; }
    }
    return true;
  };
  const grownQuad = (l: SwapLine, g: number) => { const cx = l.quad.reduce((a, p) => a + p[0], 0) / 4, cy = l.quad.reduce((a, p) => a + p[1], 0) / 4; return l.quad.map(([x, y]) => [x + Math.sign(x - cx) * g, y + Math.sign(y - cy) * g]); };
  const editedQuads = data.lines.filter((l) => ids.has(l.id)).map((l) => grownQuad(l, 1));
  for (const l of data.lines) {
    if (ids.has(l.id)) continue;
    const q = grownQuad(l, 2);
    const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(H - 1, Math.ceil(Math.max(...ys))); y++)
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(W - 1, Math.ceil(Math.max(...xs))); x++)
        if (inQuad(q, x, y) && !editedQuads.some((e) => inQuad(e, x, y))) keep[y * W + x] = 1;
  }
  for (const l of data.lines) {
    if (!ids.has(l.id)) continue;
    // The line's own quad, grown enough for its letters' soft edge, and no further.
    const q = grownQuad(l, l.inkH * 0.2 + 4);
    const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(W - 1, Math.ceil(Math.max(...xs)));
    const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, j = i * 3;
      if (keep[i] || !inQuad(q, x, y)) continue;
      if (Math.abs(orig.px[j] - clean.px[j]) > DIFF || Math.abs(orig.px[j + 1] - clean.px[j + 1]) > DIFF || Math.abs(orig.px[j + 2] - clean.px[j + 2]) > DIFF) mask[i] = 1;
    }
  }
  // Grow by 2px so anti-aliased fringes go too, then a soft 1px edge.
  const grow = (m: Uint8Array) => { const o = new Uint8Array(m); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!m[i] && (m[i - 1] || m[i + 1] || m[i - W] || m[i + W])) o[i] = 1; } return o; };
  const m2 = grow(grow(mask));
  const out = Buffer.from(orig.px);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (keep[i]) continue;
    let a = m2[i];
    if (!a) {
      const near = (x > 0 && m2[i - 1]) || (x < W - 1 && m2[i + 1]) || (y > 0 && m2[i - W]) || (y < H - 1 && m2[i + W]);
      if (!near) continue;
      a = 0.5;
    }
    const j = i * 3;
    for (let c = 0; c < 3; c++) out[j + c] = Math.round(orig.px[j + c] * (1 - a) + clean.px[j + c] * a);
  }
  return out;
}

/** Is an edge of the poster calm enough to stretch (flat colour or gradient), or does something cross it? */
function calmEdge(im: Raw, side: "top" | "bottom" | "left" | "right") {
  const { w: W, h: H, px } = im;
  const at = (x: number, y: number) => { const j = (y * W + x) * 3; return px[j] * 0.299 + px[j + 1] * 0.587 + px[j + 2] * 0.114; };
  const n = side === "top" || side === "bottom" ? W : H;
  let sum = 0, max = 0, cnt = 0;
  for (let d = 0; d < 4; d++) {
    for (let t = 1; t < n; t++) {
      const [x, y, px2, py2] = side === "top" ? [t, d, t - 1, d] : side === "bottom" ? [t, H - 1 - d, t - 1, H - 1 - d] : side === "left" ? [d, t, d, t - 1] : [W - 1 - d, t, W - 1 - d, t - 1];
      const v = Math.abs(at(x, y) - at(px2, py2));
      sum += v; cnt++; if (v > max) max = v;
    }
  }
  return sum / cnt < 2.2 && max < 30;
}

export type SwapRender = { png: Buffer; shrunk: { id: string; pct: number }[] };

/** fonts: per-line override "Family|weight" (for drawn lettering, where the closest font match is weak). */
export async function renderSwap(o: { data: SwapData; source: Buffer; clean: Buffer; edits: Record<string, string>; fonts?: Record<string, string>; size: OutSize; fit: Fit; redraw?: boolean }): Promise<SwapRender> {
  const { data } = o;
  const orig = await raw(o.source, data.w, data.h);
  const clean = await raw(o.clean, data.w, data.h);
  const pick = (l: SwapLine) => { const f = o.fonts?.[l.id]?.match(/^([A-Za-z0-9 ]{2,60})\|(\d{3})$/); return f ? { family: f[1], weight: Number(f[2]) } : null; };
  const changed = data.lines.filter((l) => typeof o.edits[l.id] === "string" && (o.redraw || o.edits[l.id].trim() !== l.text.trim() || !!pick(l)));
  const ids = new Set(changed.map((l) => l.id));
  const base = ids.size ? erased(orig, clean, data, ids) : orig.px;

  // Canvas: the poster scaled to fit (rest extended) or to fill (edges cropped).
  const W = 1080, H = o.size === "original" ? Math.round((1080 * data.h) / data.w) : SIZES[o.size].h;
  const k = o.fit === "fill" ? Math.max(W / data.w, H / data.h) : Math.min(W / data.w, H / data.h);
  const pw = Math.round(data.w * k), ph = Math.round(data.h * k);
  const ox = Math.round((W - pw) / 2), oy = Math.round((H - ph) / 2);
  const poster = await sharp(base, { raw: { width: data.w, height: data.h, channels: 3 } }).resize(pw, ph, { kernel: "lanczos3" }).png().toBuffer();
  let canvas: Sharp;
  if (ox >= 0 && oy >= 0 && (ox > 0 || oy > 0)) {
    const sides = [...(oy > 0 ? (["top", "bottom"] as const) : []), ...(ox > 0 ? (["left", "right"] as const) : [])];
    if (sides.every((s) => calmEdge(orig, s))) {
      // Flat or gradient edges: continue them, so the poster just gets taller or wider.
      canvas = sharp(await sharp(poster).extend({ top: oy, bottom: H - ph - oy, left: ox, right: W - pw - ox, extendWith: "copy" }).png().toBuffer());
    } else {
      // Something runs off the edge (a photo, a hand): a soft blurred copy behind the poster.
      const back = await sharp(base, { raw: { width: data.w, height: data.h, channels: 3 } }).resize(W, H, { fit: "cover" }).blur(48).modulate({ brightness: 0.82 }).png().toBuffer();
      canvas = sharp(await sharp(back).composite([{ input: poster, left: ox, top: oy }]).png().toBuffer());
    }
  } else {
    // Fill: crop the scaled poster to the canvas.
    canvas = sharp(await sharp(poster).extract({ left: Math.max(0, -ox), top: Math.max(0, -oy), width: Math.min(W, pw), height: Math.min(H, ph) }).png().toBuffer());
  }

  const shrunk: SwapRender["shrunk"] = [];
  const parts: string[] = [];
  let g = 0;
  for (const l of changed) {
    const text = o.edits[l.id];
    const chosen = pick(l);
    const family = chosen?.family ?? l.family;
    if (!family || !text.trim()) continue;
    const font = await swapFont(family, chosen?.weight ?? l.weight);
    if (!font) continue;
    // A chosen font has no calibration of its own on these pixels: fit it to the line's ink box.
    const p = place(font, chosen ? { ...l, family, score: 1 } : l, text, k, ox, oy, !!chosen);
    if (!p) continue;
    if (p.shrunk < 0.995) shrunk.push({ id: l.id, pct: Math.round(p.shrunk * 100) });
    const rot = l.angle ? ` transform="rotate(${l.angle.toFixed(3)} ${(ox + l.cx * k).toFixed(2)} ${(oy + l.cy * k).toFixed(2)})"` : "";
    if (p.runs) {
      parts.push(`<g${rot}>${p.runs.map((r) => `<path d="${r.d}" fill="${r.color}"/>`).join("")}</g>`);
    } else if (p.gradient) {
      g++;
      parts.push(`<defs><linearGradient id="g${g}" gradientUnits="userSpaceOnUse" x1="0" y1="${p.y1.toFixed(2)}" x2="0" y2="${p.y2.toFixed(2)}"><stop offset="0" stop-color="${p.gradient[0]}"/><stop offset="1" stop-color="${p.gradient[1]}"/></linearGradient></defs><path${rot} d="${p.d}" fill="url(#g${g})"/>`);
    } else {
      parts.push(`<path${rot} d="${p.d}" fill="${p.fill}"/>`);
    }
  }
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join("")}</svg>`);
  const png = await canvas.composite(parts.length ? [{ input: svg, left: 0, top: 0 }] : []).png({ compressionLevel: 9 }).toBuffer();
  return { png, shrunk };
}

/** A rough "about N characters" so the editor can say how much room a line has. */
export function roomFor(l: SwapLine) {
  const room = l.align === "left" ? l.maxX - (l.cx - l.inkW / 2) : l.align === "right" ? l.cx + l.inkW / 2 - l.minX : 2 * Math.min(l.anchorX - l.minX, l.maxX - l.anchorX);
  const n = Math.max(1, glyphCount(l.text));
  return Math.max(n, Math.floor((room / l.inkW) * n));
}
