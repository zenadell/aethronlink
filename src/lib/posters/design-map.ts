import "server-only";
import sharp from "sharp";
import { z } from "zod";
import { db } from "../db";
import { log } from "../syslog";
import { orderCorners, checkQuad, edgeSupport, MIN_EDGE, type Quad } from "./screen-quad";

/**
 * The design map: what in a poster design must stay exactly as it is, and where its real device
 * screens are. GPT paints the new poster; then our own code (no AI) puts every "keep" element back
 * from the original, pixel for pixel, and draws the real Knotfy page into each screen's four corners.
 * GPT never receives the Knotfy screenshot, so it cannot paint it on a clock, a box or a badge.
 *
 * The AI reads a design once and the map is saved; the admin can correct it (Admin → Showcase → Fix).
 * Coordinates are 0..1000 of the design's width and height.
 */

export type Box = [number, number, number, number]; // ymin, xmin, ymax, xmax
export type Pt = [number, number]; // x, y
export type MapRole = "keep" | "screen" | "text" | "logo";
/** unsure: our code could not confirm this screen's edges, so it is left exactly as designed (the admin can place it by hand). */
export type MapItem = { id: string; label: string; role: MapRole; box: Box; corners?: [Pt, Pt, Pt, Pt]; unsure?: boolean };
export type DesignMap = { items: MapItem[]; by: "ai" | "admin"; at: string };

const KEY = (templateId: string) => `poster:map:${templateId}`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Full-colour JPEG: unchanged areas stay unchanged however often a poster is fixed. */
export const JPEG = { quality: 95, mozjpeg: true, chromaSubsampling: "4:4:4" } as const;
const rid = () => Math.random().toString(36).slice(2, 9);

export function cleanBox(b: number[]): Box | null {
  if (!Array.isArray(b) || b.length !== 4 || b.some((v) => !Number.isFinite(v))) return null;
  const [y0, x0, y1, x1] = b.map((v) => clamp(Math.round(v), 0, 1000));
  const box: Box = [Math.min(y0, y1), Math.min(x0, x1), Math.max(y0, y1), Math.max(x0, x1)];
  return box[2] - box[0] >= 4 && box[3] - box[1] >= 4 ? box : null;
}
const boxCorners = (b: Box): [Pt, Pt, Pt, Pt] => [[b[1], b[0]], [b[3], b[0]], [b[3], b[2]], [b[1], b[2]]];

/** An admin who saves the map has looked at the screens, so their placement is trusted. */
const role_unsure = (o: { unsure?: unknown }, by: "ai" | "admin") => by === "ai" && o.unsure === true;

/** Cleans a map that came from the AI or the admin's browser. */
export function cleanMap(raw: unknown, by: "ai" | "admin"): DesignMap {
  const items: MapItem[] = [];
  const list = (raw as { items?: unknown[] })?.items;
  for (const it of Array.isArray(list) ? list.slice(0, 40) : []) {
    const o = it as Partial<MapItem> & { box?: number[]; corners?: number[][] };
    const unsure = role_unsure(o, by);
    if ((o.role as string) === "subject") continue; // older maps: big photos are left to the painter
    const role: MapRole = o.role === "screen" ? "screen" : o.role === "text" ? "text" : o.role === "logo" ? "logo" : "keep";
    const box = cleanBox(o.box ?? []);
    if (!box) continue;
    let corners: [Pt, Pt, Pt, Pt] | undefined;
    if (role === "screen") {
      const c = Array.isArray(o.corners) && o.corners.length === 4 && o.corners.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
        ? (o.corners.map(([x, y]) => [clamp(x, 0, 1000), clamp(y, 0, 1000)]) as [Pt, Pt, Pt, Pt]) : boxCorners(box);
      corners = c;
    }
    items.push({ id: typeof o.id === "string" && o.id ? o.id.slice(0, 20) : rid(), label: String(o.label ?? "").slice(0, 60) || (role === "screen" ? "Screen" : role === "text" ? "Words" : role === "logo" ? "Old logo" : "Element"), role, box, ...(corners ? { corners } : {}), ...(role === "screen" && unsure ? { unsure: true } : {}) });
  }
  return { items, by, at: new Date().toISOString() };
}

const AiMap = z.object({
  items: z.array(z.object({
    label: z.string(),
    role: z.enum(["screen", "keep", "text", "logo"]),
    box: z.array(z.number()),
    corners: z.array(z.array(z.number())).nullable(),
  })),
});

const MAP_RULES = `You map a poster design so an image AI can rebrand it without damaging it. List these elements:

1. role "screen": every REAL electronic device (smartphone, tablet, laptop, computer monitor) whose SCREEN shows an app, website or user interface. Give "corners": the four corners of the lit screen glass INSIDE the bezel, in the order top-left, top-right, bottom-right, bottom-left, each as [x, y] on a 0-1000 scale (x from the left edge, y from the top edge). Clocks, watches, boxes, cards, signs, frames, icons, badges and 3D shapes are NEVER screens.
2. role "keep": every small or medium graphic element that must stay exactly as designed and has NO words, numbers, logos or brand marks inside it: icons, ticks/checkmarks together with the box or circle behind them, symbols, arrows, stars, small illustrations, 3D objects, stickers, decorative emblems, clocks. Use corners: null.
3. role "text": every block of words or numbers (headlines, lines of text, buttons and pills with words, prices, dates, contact details, brand names), one item per block, box around the letters. Use corners: null.
4. role "logo": the design's own brand logo, icon or monogram wherever it appears outside a device screen (it must be removed when the poster is rebranded). Use corners: null.

Never list as "keep": people, hands, the big main photo, logos, plain backgrounds, borders and frames, large background patterns or textures.
"box" is the tight bounding box [ymin, xmin, ymax, xmax] on a 0-1000 scale (y from the top, x from the left). "label" is 2-5 plain words (e.g. "green tick box", "phone screen", "woman holding bag").`;

/** The saved map for a design, reading the design with the AI the first time. */
export async function designMap(templateId: string, image?: Buffer): Promise<DesignMap> {
  const saved = await db.setting.findUnique({ where: { key: KEY(templateId) } }).catch(() => null);
  if (saved) { try { return cleanMap(JSON.parse(saved.value), JSON.parse(saved.value).by === "admin" ? "admin" : "ai"); } catch { /* read again */ } }
  const src = image ?? (await db.posterTemplate.findUnique({ where: { id: templateId }, select: { sourceImage: true } }))?.sourceImage;
  if (!src) return { items: [], by: "ai", at: new Date().toISOString() };
  const map = await readDesign(Buffer.from(src));
  if (map) await saveDesignMap(templateId, map);
  return map ?? { items: [], by: "ai", at: new Date().toISOString() };
}

/** The saved map only (never reads the design with AI): null when the design hasn't been mapped yet. */
export async function savedDesignMap(templateId: string): Promise<DesignMap | null> {
  const saved = await db.setting.findUnique({ where: { key: KEY(templateId) } }).catch(() => null);
  if (!saved) return null;
  try { const v = JSON.parse(saved.value); return cleanMap(v, v.by === "admin" ? "admin" : "ai"); } catch { return null; }
}

export async function saveDesignMap(templateId: string, map: DesignMap) {
  const value = JSON.stringify(map);
  await db.setting.upsert({ where: { key: KEY(templateId) }, create: { key: KEY(templateId), value }, update: { value } });
}

async function readDesign(src: Buffer): Promise<DesignMap | null> {
  const small = await sharp(src).resize(1024, 1024, { fit: "inside" }).jpeg({ quality: 85 }).toBuffer();
  const { askJSON } = await import("../ai");
  const r = await askJSON(AiMap, "You inspect poster designs precisely. Answer strictly.", { text: MAP_RULES, images: [`data:image/jpeg;base64,${small.toString("base64")}`] }, { effort: "medium", maxTokens: 3000, name: "poster_design_map" }).catch(() => null);
  if (!r) return null;
  const map = cleanMap(r, "ai");
  // A "keep" area bigger than a seventh of the poster is a background or a photo, not an element;
  // one inside a screen is part of the screen's picture (the Knotfy page replaces it).
  const screens = map.items.filter((i) => i.role === "screen").map((i) => i.box);
  const inside = (b: Box, s: Box) => Math.max(0, Math.min(b[2], s[2]) - Math.max(b[0], s[0])) * Math.max(0, Math.min(b[3], s[3]) - Math.max(b[1], s[1])) > 0.6 * (b[2] - b[0]) * (b[3] - b[1]);
  map.items = map.items.filter((i) => (i.role !== "keep" && i.role !== "logo") || ((i.box[2] - i.box[0]) * (i.box[3] - i.box[1]) < 140_000 && !screens.some((s) => inside(i.box, s))));
  const g = await gray(src);
  for (const it of map.items) {
    if (it.role !== "screen") continue;
    // The AI's corner points on the whole poster are often wrong (a thin strip on a tilted phone).
    // Our code checks them against the picture; if they fail, the AI looks again at a close-up of
    // that one device, which is far more accurate. Still unsure: the screen is left as designed.
    let c = it.corners ? settle(g, it.corners) : null;
    let why = c ? screenProblem(g, c, it.box) : "no corners";
    if (why) {
      const z = await zoomCorners(src, it.box).catch(() => null);
      const c2 = z ? settle(g, z) : null;
      const why2 = c2 ? screenProblem(g, c2, it.box) : "close-up found no screen";
      if (c2 && !why2) { c = c2; why = null; } else why = `${why}; close-up: ${why2}`;
    }
    if (c) it.corners = c;
    if (why) { it.unsure = true; log("showcase", "warn", "screen left as designed", { screen: it.label, why }); }
  }
  log("showcase", "info", "design map read", { items: map.items.map((i) => `${i.role}: ${i.label}${i.unsure ? " (unsure, left as designed)" : ""}`) });
  return map;
}

/** Puts corners (0..1000) in screen order and snaps their sides to the real edges in the picture. */
export function settle(g: Gray, corners: Pt[]): [Pt, Pt, Pt, Pt] {
  const ordered = orderCorners(corners.map(([x, y]) => [x, y] as Pt)) as [Pt, Pt, Pt, Pt];
  return orderCorners(refineQuad(g, ordered)) as [Pt, Pt, Pt, Pt];
}

/** Why these corners (0..1000) are not a screen we can safely draw into, or null when they are. */
function screenProblem(g: Gray, corners: [Pt, Pt, Pt, Pt], box: Box): string | null {
  const q = corners.map(([x, y]) => [(x / 1000) * g.w, (y / 1000) * g.h]) as Quad;
  const chk = checkQuad(q, { x0: (box[1] / 1000) * g.w, y0: (box[0] / 1000) * g.h, x1: (box[3] / 1000) * g.w, y1: (box[2] / 1000) * g.h }, g.w, g.h);
  if (!chk.ok) return chk.reason;
  const e = edgeSupport(g, q);
  if (Math.min(...e) < MIN_EDGE) return `its sides don't follow the screen's edge (${e.map((v) => Math.round(v * 100) + "%").join(", ")})`;
  return null;
}

const ZoomCorners = z.object({ found: z.boolean(), corners: z.array(z.array(z.number())) });
/** Asks the AI for one screen's corners on a close-up of that device; returns them on the poster's 0..1000 scale. */
async function zoomCorners(src: Buffer, box: Box): Promise<Pt[] | null> {
  const meta = await sharp(src).metadata();
  const W = meta.width || 1000, H = meta.height || 1000;
  const bw = box[3] - box[1], bh = box[2] - box[0], pad = 0.2;
  const x0 = Math.max(0, Math.floor(((box[1] - bw * pad) / 1000) * W)), y0 = Math.max(0, Math.floor(((box[0] - bh * pad) / 1000) * H));
  const x1 = Math.min(W, Math.ceil(((box[3] + bw * pad) / 1000) * W)), y1 = Math.min(H, Math.ceil(((box[2] + bh * pad) / 1000) * H));
  if (x1 - x0 < 16 || y1 - y0 < 16) return null;
  const crop = await sharp(src).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).resize(768, 768, { fit: "inside" }).jpeg({ quality: 90 }).toBuffer();
  const { askJSON } = await import("../ai");
  const r = await askJSON(ZoomCorners, "You locate device screens in images with pixel precision.", {
    text: "This picture is a close-up of one device. Find the lit SCREEN GLASS of the main device (inside its bezel, not the bezel or the body). Give its four corners as [x, y] on a 0-1000 scale of THIS picture (x from the left edge, y from the top edge). If the screen has rounded corners, give where its straight sides would meet. If there is no device screen, found=false.",
    images: [`data:image/jpeg;base64,${crop.toString("base64")}`],
  }, { effort: "medium", maxTokens: 1500, name: "screen_corners" });
  if (!r?.found || r.corners.length !== 4 || r.corners.some((p) => p.length !== 2 || !p.every(Number.isFinite))) return null;
  return r.corners.map(([x, y]) => [((x0 + (clamp(x, 0, 1000) / 1000) * (x1 - x0)) / W) * 1000, ((y0 + (clamp(y, 0, 1000) / 1000) * (y1 - y0)) / H) * 1000] as Pt);
}

/* ── Pixels ─────────────────────────────────────────────────────────────── */

type Gray = { d: Float32Array; w: number; h: number };
export async function gray(buf: Buffer): Promise<Gray> {
  const { data, info } = await sharp(buf).removeAlpha().grayscale().raw().toBuffer({ resolveWithObject: true });
  const d = new Float32Array(info.width * info.height);
  for (let i = 0; i < d.length; i++) d[i] = data[i];
  return { d, w: info.width, h: info.height };
}

/**
 * Snaps each side of a screen to the strongest straight edge near where the AI put it (the edge
 * between the lit screen and the bezel), then takes the corners where the sides meet.
 */
export function refineQuad(g: Gray, corners: [Pt, Pt, Pt, Pt]): [Pt, Pt, Pt, Pt] {
  const P = corners.map(([x, y]) => [(x / 1000) * g.w, (y / 1000) * g.h]);
  const cx = P.reduce((a, p) => a + p[0], 0) / 4, cy = P.reduce((a, p) => a + p[1], 0) / 4;
  const reach = Math.max(4, Math.round(Math.min(g.w, g.h) * 0.022));
  const grad = (x: number, y: number) => {
    const xi = clamp(Math.round(x), 1, g.w - 2), yi = clamp(Math.round(y), 1, g.h - 2);
    return [(g.d[yi * g.w + xi + 1] - g.d[yi * g.w + xi - 1]) / 2, (g.d[(yi + 1) * g.w + xi] - g.d[(yi - 1) * g.w + xi]) / 2];
  };
  const lines: { p: number[]; d: number[] }[] = [];
  for (let i = 0; i < 4; i++) {
    const a = P[i], b = P[(i + 1) % 4];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 8) return corners;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const d0 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    // A lit screen is brighter than the bezel around it: going outward across the screen's edge the
    // picture gets darker. The bezel's own outer edge goes the other way, so it can't be mistaken for it.
    let best = { s: 0, p: mid, d: d0 };
    for (let ang = -2; ang <= 2; ang += 0.5) {
      const r = (ang * Math.PI) / 180;
      const d = [d0[0] * Math.cos(r) - d0[1] * Math.sin(r), d0[0] * Math.sin(r) + d0[1] * Math.cos(r)];
      let n = [-d[1], d[0]];
      if (n[0] * (mid[0] - cx) + n[1] * (mid[1] - cy) < 0) n = [-n[0], -n[1]]; // outward
      for (let off = -reach; off <= reach; off++) {
        let s = 0, k = 0;
        for (let t = -0.38; t <= 0.38; t += 0.76 / 48) {
          const x = mid[0] + d[0] * t * len + n[0] * off, y = mid[1] + d[1] * t * len + n[1] * off;
          const [gx, gy] = grad(x, y);
          s += Math.max(0, -(gx * n[0] + gy * n[1])); k++;
        }
        const score = s / k - Math.abs(off) * 0.04;
        if (score > best.s) best = { s: score, p: [mid[0] + n[0] * off, mid[1] + n[1] * off], d };
      }
    }
    // A weak edge means there's nothing to snap to: keep the AI's line.
    lines.push(best.s > 4 ? { p: best.p, d: best.d } : { p: mid, d: d0 });
  }
  const out: Pt[] = [];
  for (let i = 0; i < 4; i++) {
    const L1 = lines[(i + 3) % 4], L2 = lines[i];
    const den = L1.d[0] * L2.d[1] - L1.d[1] * L2.d[0];
    if (Math.abs(den) < 1e-6) return corners;
    const t = ((L2.p[0] - L1.p[0]) * L2.d[1] - (L2.p[1] - L1.p[1]) * L2.d[0]) / den;
    const x = L1.p[0] + L1.d[0] * t, y = L1.p[1] + L1.d[1] * t;
    if (Math.hypot(x - P[i][0], y - P[i][1]) > reach * 2.5) return corners;
    out.push([(x / g.w) * 1000, (y / g.h) * 1000]);
  }
  return out as [Pt, Pt, Pt, Pt];
}

type Rgb = { d: Buffer; w: number; h: number };
async function rgb(buf: Buffer, w?: number, h?: number): Promise<Rgb> {
  let s = sharp(buf).removeAlpha();
  if (w && h) s = s.resize(w, h, { fit: "fill", kernel: "lanczos3" });
  const { data, info } = await s.toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
}

/** Best (dx, dy) that puts the original patch on the same thing in the painted image, and how well it matches. */
function locate(tpl: Rgb, out: Rgb, x0: number, y0: number, x1: number, y1: number, reach: number) {
  const step = Math.max(1, Math.round(Math.max(x1 - x0, y1 - y0) / 60));
  const pts: number[] = [];
  for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) pts.push(x, y);
  const lum = (im: Rgb, x: number, y: number) => { const i = (y * im.w + x) * 3; return im.d[i] * 0.299 + im.d[i + 1] * 0.587 + im.d[i + 2] * 0.114; };
  const a = new Float32Array(pts.length / 2);
  let ma = 0;
  for (let i = 0; i < a.length; i++) { a[i] = lum(tpl, pts[i * 2], pts[i * 2 + 1]); ma += a[i]; }
  ma /= a.length;
  let va = 0;
  for (let i = 0; i < a.length; i++) va += (a[i] - ma) ** 2;
  const ncc = (dx: number, dy: number) => {
    let mb = 0, n = 0;
    const b = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) {
      const x = pts[i * 2] + dx, y = pts[i * 2 + 1] + dy;
      if (x < 0 || y < 0 || x >= out.w || y >= out.h) return -1;
      b[i] = lum(out, x, y); mb += b[i]; n++;
    }
    mb /= n;
    let vb = 0, c = 0;
    for (let i = 0; i < a.length; i++) { vb += (b[i] - mb) ** 2; c += (a[i] - ma) * (b[i] - mb); }
    if (va < 1e-3 || vb < 1e-3) { // flat patch: compare levels instead
      let e = 0; for (let i = 0; i < a.length; i++) e += Math.abs(a[i] - b[i]);
      return 1 - e / a.length / 40;
    }
    return c / Math.sqrt(va * vb);
  };
  let best = { dx: 0, dy: 0, s: ncc(0, 0) };
  const coarse = Math.max(1, Math.round(reach / 6));
  for (let dy = -reach; dy <= reach; dy += coarse) for (let dx = -reach; dx <= reach; dx += coarse) {
    const s = ncc(dx, dy); if (s > best.s + 0.01) best = { dx, dy, s };
  }
  const c0 = { ...best };
  for (let dy = c0.dy - coarse; dy <= c0.dy + coarse; dy++) for (let dx = c0.dx - coarse; dx <= c0.dx + coarse; dx++) {
    const s = ncc(dx, dy); if (s > best.s) best = { dx, dy, s };
  }
  return best;
}

/**
 * How much of each original pixel to put back: the element itself, not the background around it.
 * On a calm background the element is what differs from the colour around the box (holes inside
 * it, like a white tick on a green box, are filled in). On a busy background, the whole box.
 */
function matte(tpl: Rgb, x0: number, y0: number, x1: number, y1: number): Float32Array {
  const w = x1 - x0, h = y1 - y0;
  const ring: number[][] = [[], [], []];
  const m = Math.max(2, Math.round(Math.min(w, h) * 0.06));
  for (let y = y0 - m; y < y1 + m; y++) for (let x = x0 - m; x < x1 + m; x++) {
    if (x >= x0 && x < x1 && y >= y0 && y < y1) continue;
    if (x < 0 || y < 0 || x >= tpl.w || y >= tpl.h) continue;
    const i = (y * tpl.w + x) * 3;
    ring[0].push(tpl.d[i]); ring[1].push(tpl.d[i + 1]); ring[2].push(tpl.d[i + 2]);
  }
  const a = new Float32Array(w * h);
  const med = ring.map((c) => { const s = [...c].sort((p, q) => p - q); return s[s.length >> 1] ?? 0; });
  const spread = ring[0].length ? Math.sqrt(ring.reduce((acc, c, k) => acc + c.reduce((t, v) => t + (v - med[k]) ** 2, 0) / c.length, 0) / 3) : 99;
  const feather = (x: number, y: number) => Math.min(1, (Math.min(x, y, w - 1 - x, h - 1 - y) + 1) / 3);
  if (spread > 16) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = feather(x, y); return a; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y + y0) * tpl.w + (x + x0)) * 3;
    const d = Math.sqrt(((tpl.d[i] - med[0]) ** 2 + (tpl.d[i + 1] - med[1]) ** 2 + (tpl.d[i + 2] - med[2]) ** 2) / 3);
    a[y * w + x] = clamp((d - 6) / 18, 0, 1);
  }
  // Fill the holes: anything the background can't reach from the box edge belongs to the element.
  const seen = new Uint8Array(w * h);
  const q: number[] = [];
  for (let x = 0; x < w; x++) { q.push(x, 0, x, h - 1); }
  for (let y = 0; y < h; y++) { q.push(0, y, w - 1, y); }
  while (q.length) {
    const y = q.pop()!, x = q.pop()!;
    const k = y * w + x;
    if (seen[k] || a[k] >= 0.5) continue;
    seen[k] = 1;
    if (x > 0) q.push(x - 1, y); if (x < w - 1) q.push(x + 1, y); if (y > 0) q.push(x, y - 1); if (y < h - 1) q.push(x, y + 1);
  }
  for (let k = 0; k < a.length; k++) if (!seen[k]) a[k] = 1;
  // Soften the edge by one pixel so it sits in the painted image without a hard cut.
  const b = new Float32Array(a);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s = Math.max(s, a[(y + dy) * w + x + dx]);
    b[y * w + x] = (a[y * w + x] + s) / 2;
  }
  return b;
}

/** Puts the original element back over the painted image (where the painter put it, or where it was). Never over words. */
function putBack(tpl: Rgb, out: Rgb, box: Box, words: Box[], pad = 0.01): { moved: boolean; score: number } {
  const x0 = clamp(Math.floor((box[1] / 1000 - pad) * tpl.w), 0, tpl.w - 1);
  const y0 = clamp(Math.floor((box[0] / 1000 - pad) * tpl.h), 0, tpl.h - 1);
  const x1 = clamp(Math.ceil((box[3] / 1000 + pad) * tpl.w), x0 + 1, tpl.w);
  const y1 = clamp(Math.ceil((box[2] / 1000 + pad) * tpl.h), y0 + 1, tpl.h);
  const reach = Math.max(4, Math.round(Math.min(tpl.w, tpl.h) * 0.02));
  const found = locate(tpl, out, x0, y0, x1, y1, reach);
  // Found where the painter kept it: put it back exactly there. Not found (painted over or
  // replaced): put it back where it was in the design.
  const { dx, dy } = found.s >= 0.55 ? found : { dx: 0, dy: 0 };
  const a = matte(tpl, x0, y0, x1, y1);
  const w = x1 - x0;
  // The painter rewrites the words, so the original's words must never come back.
  const no = words.map((b) => [(b[1] / 1000 - 0.006) * out.w, (b[0] / 1000 - 0.006) * out.h, (b[3] / 1000 + 0.006) * out.w, (b[2] / 1000 + 0.006) * out.h]);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const al = a[(y - y0) * w + (x - x0)];
    if (al <= 0) continue;
    const tx = x + dx, ty = y + dy;
    if (no.some(([a0, b0, a1, b1]) => (tx >= a0 && tx <= a1 && ty >= b0 && ty <= b1) || (x >= a0 && x <= a1 && y >= b0 && y <= b1))) continue;
    if (tx < 0 || ty < 0 || tx >= out.w || ty >= out.h) continue;
    const i = (y * tpl.w + x) * 3, j = (ty * out.w + tx) * 3;
    for (let c = 0; c < 3; c++) out.d[j + c] = Math.round(out.d[j + c] * (1 - al) + tpl.d[i + c] * al);
  }
  return { moved: dx !== 0 || dy !== 0, score: Math.round(found.s * 100) / 100 };
}

/* ── Screens: a real screenshot drawn into four corners (perspective), by our code ── */

function homography(src: Pt[], dst: Pt[]): number[] | null {
  // Solves dst = H · src for the 8 unknowns (h33 = 1).
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return [...A.map((row, i) => row[8] / row[i]), 1];
}

/**
 * What stands IN FRONT of a screen in the original design (raised hands, heads, a cup): those pixels
 * must stay, the Knotfy page goes only behind them. In the original, the screen glass is mostly one
 * colour; anything clearly different that reaches in from the screen's edge is in front of it. Content
 * shown ON the screen (a logo in the middle) doesn't touch the edge, so it's still replaced.
 */
function inFront(tpl: Rgb, cover: (x: number, y: number) => boolean, X0: number, Y0: number, X1: number, Y1: number, dx: number, dy: number, hole: (x: number, y: number) => boolean = () => false, nearHole: (x: number, y: number) => boolean = () => false): Uint8Array | null {
  const bw = X1 - X0 + 1, bh = Y1 - Y0 + 1, n = bw * bh;
  const inQ = new Uint8Array(n), col = new Float32Array(n * 3);
  const rs: number[] = [], gs: number[] = [], bs: number[] = [];
  // 2 = a hole kept for a device floating in front: not the screen's outer edge, never searched.
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    if (!cover(x, y)) continue;
    if (hole(x, y)) { inQ[(y - Y0) * bw + (x - X0)] = 2; continue; }
    const tx = Math.round(x - dx), ty = Math.round(y - dy);
    if (tx < 0 || ty < 0 || tx >= tpl.w || ty >= tpl.h) continue;
    const k = (y - Y0) * bw + (x - X0), j = (ty * tpl.w + tx) * 3;
    inQ[k] = 1; col[k * 3] = tpl.d[j]; col[k * 3 + 1] = tpl.d[j + 1]; col[k * 3 + 2] = tpl.d[j + 2];
    rs.push(tpl.d[j]); gs.push(tpl.d[j + 1]); bs.push(tpl.d[j + 2]);
  }
  if (rs.length < 50) return null;
  const med = (a: number[]) => a.sort((m, q) => m - q)[a.length >> 1];
  const bg = [med(rs), med(gs), med(bs)];
  const dist = (k: number) => Math.hypot(col[k * 3] - bg[0], col[k * 3 + 1] - bg[1], col[k * 3 + 2] - bg[2]);
  const front = new Uint8Array(n), stack: number[] = [];
  const edge = (k: number) => { const x = k % bw, y = (k / bw) | 0; return x === 0 || y === 0 || x === bw - 1 || y === bh - 1 || !inQ[k - 1] || !inQ[k + 1] || !inQ[k - bw] || !inQ[k + bw]; };
  const isIn = (k: number) => inQ[k] === 1;
  // A floating device's own body or shadow crossing the screen's edge is not a hand reaching in.
  const seedOk = (k: number) => !nearHole(X0 + (k % bw), Y0 + ((k / bw) | 0));
  for (let k = 0; k < n; k++) if (isIn(k) && edge(k) && dist(k) > 55 && seedOk(k)) { front[k] = 1; stack.push(k); }
  while (stack.length) {
    const k = stack.pop()!, x = k % bw;
    for (const m of [x > 0 ? k - 1 : -1, x < bw - 1 ? k + 1 : -1, k - bw, k + bw]) {
      if (m < 0 || m >= n || front[m] || !isIn(m) || dist(m) <= 55) continue;
      front[m] = 1; stack.push(m);
    }
  }
  // Soft edges of hands and hair: grow twice into pixels that are still a little off the glass colour.
  for (let pass = 0; pass < 2; pass++) {
    const add: number[] = [];
    for (let k = 0; k < n; k++) if (isIn(k) && !front[k] && dist(k) > 22 && ((k % bw > 0 && front[k - 1]) || (k % bw < bw - 1 && front[k + 1]) || front[k - bw] || front[k + bw])) add.push(k);
    for (const k of add) front[k] = 1;
  }
  let count = 0, total = 0;
  for (let k = 0; k < n; k++) { total += isIn(k) ? 1 : 0; count += front[k]; }
  // A screen whose original picture is busy right to its edges isn't "one colour": don't guess there.
  return count / Math.max(1, total) > 0.35 ? null : front;
}

/** Is (x, y) inside a convex quad (corners clockwise on the image)? */
const inQuad = (q: Pt[], x: number, y: number) => q.every((a, i) => { const b = q[(i + 1) % 4]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });

async function drawScreen(out: Rgb, corners: [Pt, Pt, Pt, Pt], shot: { phone: Buffer; wide: Buffer }, tpl?: Rgb, shift: [number, number] = [0, 0], keep: Pt[][] = []) {
  const Q = corners.map(([x, y]) => [(x / 1000) * out.w, (y / 1000) * out.h] as Pt);
  const wTop = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]), wBot = Math.hypot(Q[2][0] - Q[3][0], Q[2][1] - Q[3][1]);
  const hL = Math.hypot(Q[3][0] - Q[0][0], Q[3][1] - Q[0][1]), hR = Math.hypot(Q[2][0] - Q[1][0], Q[2][1] - Q[1][1]);
  const sw = Math.max(8, Math.round((wTop + wBot) / 2)), sh = Math.max(8, Math.round((hL + hR) / 2));
  const tall = sh / sw > 1.2;
  // The page fills the screen from the top, like a phone showing it (no squashing).
  const page = await sharp(tall ? shot.phone : shot.wide).resize(sw * 2, sh * 2, { fit: "cover", position: "top", kernel: "lanczos3" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const PW = page.info.width, PH = page.info.height;
  const H = homography(Q, [[0, 0], [PW, 0], [PW, PH], [0, PH]]);
  if (!H) return;
  const radius = (tall ? 0.11 : 0.012) * PW;
  const inside = (u: number, v: number) => {
    if (u < 0 || v < 0 || u > PW || v > PH) return false;
    const cx = u < radius ? radius : u > PW - radius ? PW - radius : u;
    const cy = v < radius ? radius : v > PH - radius ? PH - radius : v;
    return (u - cx) ** 2 + (v - cy) ** 2 <= radius * radius;
  };
  const map = (x: number, y: number): Pt => { const d = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; };
  const xs = Q.map((p) => p[0]), ys = Q.map((p) => p[1]);
  const X0 = Math.max(0, Math.floor(Math.min(...xs)) - 1), X1 = Math.min(out.w - 1, Math.ceil(Math.max(...xs)) + 1);
  const Y0 = Math.max(0, Math.floor(Math.min(...ys)) - 1), Y1 = Math.min(out.h - 1, Math.ceil(Math.max(...ys)) + 1);
  const px = page.data;
  // Floating devices are kept separately, so the "in front" search must not start from them (it would
  // spread from a phone into the lettering beside it and keep that too).
  const near = keep.map((q) => { const cx = q.reduce((a, p) => a + p[0], 0) / q.length, cy = q.reduce((a, p) => a + p[1], 0) / q.length; return q.map(([x, y]) => [cx + (x - cx) * 1.4, cy + (y - cy) * 1.4] as Pt); });
  const front = tpl ? inFront(tpl, (x, y) => { const [u, v] = map(x + 0.5, y + 0.5); return inside(u, v); }, X0, Y0, X1, Y1, shift[0], shift[1], (x, y) => near.some((q) => inQuad(q, x + 0.5, y + 0.5)), (x, y) => near.some((q) => inQuad(q, x + 0.5, y + 0.5))) : null;
  const bw = X1 - X0 + 1;
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    if (front?.[(y - Y0) * bw + (x - X0)]) continue; // a hand or head in front of the screen stays
    if (keep.some((q) => inQuad(q, x + 0.5, y + 0.5))) continue; // a device floating in front of this screen stays
    let cov = 0;
    for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { const [u, v] = map(x + ox, y + oy); if (inside(u, v)) cov++; }
    if (!cov) continue;
    const [u, v] = map(x + 0.5, y + 0.5);
    const uu = clamp(u - 0.5, 0, PW - 1.001), vv = clamp(v - 0.5, 0, PH - 1.001);
    const ix = Math.floor(uu), iy = Math.floor(vv), fx = uu - ix, fy = vv - iy;
    const j = (y * out.w + x) * 3, al = cov / 4;
    for (let c = 0; c < 3; c++) {
      const p00 = px[(iy * PW + ix) * 3 + c], p10 = px[(iy * PW + ix + 1) * 3 + c], p01 = px[((iy + 1) * PW + ix) * 3 + c], p11 = px[((iy + 1) * PW + ix + 1) * 3 + c];
      const val = p00 * (1 - fx) * (1 - fy) + p10 * fx * (1 - fy) + p01 * (1 - fx) * fy + p11 * fx * fy;
      out.d[j + c] = Math.round(out.d[j + c] * (1 - al) + val * al);
    }
  }
}

let shots: { phone: Buffer; wide: Buffer } | null = null;
async function knotfyShots() {
  if (shots) return shots;
  const { readFile } = await import("node:fs/promises");
  const path = await import("node:path");
  const dir = path.join(process.cwd(), "public/upsell");
  shots = { phone: await readFile(path.join(dir, "knotfy-home-phone.jpg")), wide: await readFile(path.join(dir, "knotfy-home.jpg")) };
  return shots;
}

/**
 * Finishes a painted poster with the map: every "keep" element is put back from the original (where
 * the painter put it, never over words), and each screen gets the real Knotfy page. All by our code:
 * no AI, no cost.
 */
export async function applyDesignMap(p: { painted: Buffer; design: Buffer; map: DesignMap; screens: boolean; only?: string[] }): Promise<{ image: Buffer; report: string[] }> {
  const meta = await sharp(p.design).metadata();
  const W = meta.width || 1080, H = meta.height || 1350;
  const tpl = await rgb(p.design);
  const out = await rgb(p.painted, W, H);
  const report: string[] = [];
  const pick = (i: MapItem) => !p.only || p.only.includes(i.id);
  const words = p.map.items.filter((i) => i.role === "text").map((i) => i.box);
  for (const it of p.map.items) {
    if (!pick(it) || it.role !== "keep") continue;
    const r = putBack(tpl, out, it.box, words);
    report.push(`${it.label}: put back${r.moved ? " where the painter moved it" : ""} (match ${r.score})`);
  }
  if (p.screens && p.map.items.some((i) => pick(i) && i.role === "screen")) {
    const s = await knotfyShots();
    // If the painter nudged the whole picture by a few pixels, the screens move with it.
    const g = locate(tpl, out, Math.round(W * 0.08), Math.round(H * 0.08), Math.round(W * 0.92), Math.round(H * 0.92), Math.max(4, Math.round(Math.min(W, H) * 0.02)));
    const sx = g.s > 0.3 ? (g.dx / W) * 1000 : 0, sy = g.s > 0.3 ? (g.dy / H) * 1000 : 0;
    // Checked again here (older saved maps were never checked): a screen we're not sure of is left
    // exactly as designed. Bigger screens go first, so a phone floating in front of a laptop is drawn
    // over it, never under it.
    const gd = await gray(p.design);
    const ready: { it: MapItem; c: [Pt, Pt, Pt, Pt]; size: number }[] = [];
    for (const it of p.map.items) {
      if (!pick(it) || it.role !== "screen" || !it.corners) continue;
      // Snapped to the real edges again: maps saved before 14 Dec 2026 never were. The admin's own placement is kept.
      const c = p.map.by === "admin" ? orderCorners(it.corners) as [Pt, Pt, Pt, Pt] : settle(gd, it.corners);
      const why = it.unsure ? "its edges could not be confirmed" : p.map.by === "admin" ? null : screenProblem(gd, c, it.box);
      if (why) { report.push(`${it.label}: left as designed (${why})`); continue; }
      ready.push({ it, c, size: (it.box[2] - it.box[0]) * (it.box[3] - it.box[1]) });
    }
    ready.sort((a, b) => b.size - a.size);
    // Devices floating in front of a bigger screen (a phone over a laptop page) keep their own pixels,
    // bezel included, while the bigger screen is drawn; a sure one then gets its own Knotfy page.
    const toPx = (c: Pt[], grow: number): Pt[] => {
      const cx = c.reduce((a, q) => a + q[0], 0) / 4, cy = c.reduce((a, q) => a + q[1], 0) / 4;
      return c.map(([x, y]) => [((cx + (x - cx) * grow + sx) / 1000) * W, ((cy + (y - cy) * grow + sy) / 1000) * H] as Pt);
    };
    const boxQuad = (b: Box): Pt[] => [[b[1], b[0]], [b[3], b[0]], [b[3], b[2]], [b[1], b[2]]];
    const overlaps = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])) > 0.3 * (b[2] - b[0]) * (b[3] - b[1]);
    const screens = p.map.items.filter((i) => i.role === "screen");
    for (const { it, c, size } of ready) {
      const inner = screens.filter((o) => o.id !== it.id && (o.box[2] - o.box[0]) * (o.box[3] - o.box[1]) < size && overlaps(it.box, o.box));
      // A device floating in front whose shape we couldn't confirm can't be cut out cleanly: rather than
      // leave a patch of the old picture around it, this screen stays as designed too.
      const blocked = inner.find((o) => !ready.some((x) => x.it.id === o.id) && (!p.only || pick(o)));
      if (blocked) { report.push(`${it.label}: left as designed (${blocked.label} floats in front and its edges could not be confirmed)`); continue; }
      const keep = inner.map((o) => {
        const r = ready.find((x) => x.it.id === o.id);
        return r ? toPx(r.c, 1.12) : toPx(boxQuad(o.box), 1.03);
      });
      await drawScreen(out, c.map(([x, y]) => [x + sx, y + sy]) as [Pt, Pt, Pt, Pt], s, tpl, [(sx / 1000) * W, (sy / 1000) * H], keep);
      report.push(`${it.label}: Knotfy page drawn in${sx || sy ? " (picture had shifted)" : ""}`);
    }
  }
  const image = await sharp(out.d, { raw: { width: out.w, height: out.h, channels: 3 } }).jpeg(JPEG).toBuffer();
  return { image, report };
}

/** Copies the original design's pixels back into one area of the poster (the "bring back the original" fix). */
export async function restoreArea(p: { current: Buffer; design: Buffer; box: Box }): Promise<Buffer> {
  const meta = await sharp(p.current).metadata();
  const W = meta.width || 1080, H = meta.height || 1350;
  const tpl = await rgb(p.design, W, H);
  const out = await rgb(p.current);
  const x0 = Math.floor((p.box[1] / 1000) * W), y0 = Math.floor((p.box[0] / 1000) * H);
  const x1 = Math.ceil((p.box[3] / 1000) * W), y1 = Math.ceil((p.box[2] / 1000) * H);
  const f = Math.max(2, Math.round(Math.min(W, H) * 0.004));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const al = Math.min(1, (Math.min(x - x0, y - y0, x1 - 1 - x, y1 - 1 - y) + 1) / f);
    const i = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) out.d[i + c] = Math.round(out.d[i + c] * (1 - al) + tpl.d[i + c] * al);
  }
  return sharp(out.d, { raw: { width: W, height: H, channels: 3 } }).jpeg(JPEG).toBuffer();
}

/** Is this part of the original design still on the poster (e.g. the old logo the painter should have removed)? */
export async function stillThere(p: { current: Buffer; design: Buffer; box: Box }): Promise<boolean> {
  const meta = await sharp(p.current).metadata();
  const W = meta.width || 1080, H = meta.height || 1350;
  const tpl = await rgb(p.design, W, H), out = await rgb(p.current);
  const x0 = Math.floor((p.box[1] / 1000) * W), y0 = Math.floor((p.box[0] / 1000) * H);
  const x1 = Math.max(x0 + 2, Math.ceil((p.box[3] / 1000) * W)), y1 = Math.max(y0 + 2, Math.ceil((p.box[2] / 1000) * H));
  return locate(tpl, out, x0, y0, x1, y1, 3).s > 0.8;
}

/** Snaps a screen the admin drew roughly (a box or four corners) to the device's real screen edges. */
export async function snapScreen(design: Buffer, corners: [Pt, Pt, Pt, Pt]): Promise<[Pt, Pt, Pt, Pt]> {
  return refineQuad(await gray(design), corners);
}
