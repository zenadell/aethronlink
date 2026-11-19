/**
 * Knotfy poster templates: a layered, editable JSON format.
 *
 * Coordinates (x, y, w, h) are percentages of the canvas (0–100), so one template can render at
 * several sizes. Pixel values (font size, radius, stroke, padding) are measured on a 1080px-wide
 * canvas; every preset is 1080 wide, so they are real pixels at full size.
 *
 * Colours are "#rrggbb", "transparent", or "$swatchId" pointing into the palette, so recolouring a
 * whole design is one palette change. This file is shared by the server (renderer, AI) and the
 * browser (editors), so it must stay free of server-only imports.
 */

export const SIZES = {
  square: { w: 1080, h: 1080, label: "Square", hint: "1080 × 1080 · feed post" },
  portrait: { w: 1080, h: 1350, label: "Portrait", hint: "1080 × 1350 · tall feed post" },
  story: { w: 1080, h: 1920, label: "Story", hint: "1080 × 1920 · Status, Stories, Reels" },
} as const;
export type SizeKey = keyof typeof SIZES;
export const SIZE_KEYS = Object.keys(SIZES) as SizeKey[];
export const isSize = (v: unknown): v is SizeKey => typeof v === "string" && v in SIZES;

/** Picks the preset closest to an image's aspect ratio. */
export function sizeForAspect(w: number, h: number): SizeKey {
  const r = h / Math.max(1, w);
  return SIZE_KEYS.reduce((best, k) => (Math.abs(SIZES[k].h / SIZES[k].w - r) < Math.abs(SIZES[best].h / SIZES[best].w - r) ? k : best), "square" as SizeKey);
}

export const ROLES = ["business_name", "product_name", "price", "old_price", "offer", "cta", "link", "tagline", "logo", "product_photo", "decoration"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = {
  business_name: "Business name", product_name: "Product name", price: "Price", old_price: "Old price", offer: "Offer",
  cta: "Call to action", link: "Link", tagline: "Tagline", logo: "Logo", product_photo: "Product photo", decoration: "Decoration",
};
/** Roles whose text comes from the seller. Everything else is design and never changes on fill. */
export const TEXT_ROLES = ["business_name", "product_name", "price", "old_price", "offer", "cta", "link", "tagline"] as const;
export type TextRole = (typeof TEXT_ROLES)[number];

export const CATEGORIES = ["fashion", "beauty", "food", "gadgets", "home", "hair", "events", "services", "sale", "general"] as const;
export type Category = (typeof CATEGORIES)[number];

/** Bundled fonts (OFL). `cat` drives the reference rebuild: a font is swapped for a sibling in the same family of looks. */
export const FONTS = {
  inter: { label: "Inter", cat: "sans", weights: [400, 600, 800], italic: [] as number[] },
  "space-grotesk": { label: "Space Grotesk", cat: "sans", weights: [500, 700], italic: [] as number[] },
  poppins: { label: "Poppins", cat: "geometric", weights: [400, 600, 800], italic: [] as number[] },
  montserrat: { label: "Montserrat", cat: "geometric", weights: [500, 800], italic: [] as number[] },
  "playfair-display": { label: "Playfair Display", cat: "serif", weights: [400, 700], italic: [400] },
  "dm-serif-display": { label: "DM Serif Display", cat: "serif", weights: [400], italic: [400] },
  fraunces: { label: "Fraunces", cat: "serif", weights: [400, 700], italic: [] as number[] },
  "bebas-neue": { label: "Bebas Neue", cat: "condensed", weights: [400], italic: [] as number[] },
  anton: { label: "Anton", cat: "condensed", weights: [400], italic: [] as number[] },
  "archivo-black": { label: "Archivo Black", cat: "heavy", weights: [400], italic: [] as number[] },
  pacifico: { label: "Pacifico", cat: "script", weights: [400], italic: [] as number[] },
  caveat: { label: "Caveat", cat: "script", weights: [700], italic: [] as number[] },
} as const;
export type FontId = keyof typeof FONTS;
export const FONT_IDS = Object.keys(FONTS) as FontId[];
export const isFont = (v: unknown): v is FontId => typeof v === "string" && v in FONTS;
export type GoogleFont = `g:${string}`;
export const isGoogleFont = (v: unknown): v is GoogleFont => typeof v === "string" && /^g:[A-Za-z0-9 ]{2,60}$/.test(v);
/** The CSS family name a layer draws with. */
export const fontLabel = (f: FontId | GoogleFont) => (isGoogleFont(f) ? f.slice(2) : FONTS[f].label);
/** Snaps a weight to the nearest one bundled for that font. */
export const snapWeight = (font: FontId, w: number) => [...FONTS[font].weights].reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));

export const SHAPES = ["rect", "ellipse", "ring", "triangle", "burst", "star", "blob", "line", "wave"] as const;
export type ShapeKind = (typeof SHAPES)[number];
export const MASKS = ["none", "rounded", "circle", "arch", "pill"] as const;
export type Mask = (typeof MASKS)[number];
export const ALIGNS = ["left", "center", "right"] as const;
export const VALIGNS = ["top", "middle", "bottom"] as const;

export type Color = string;
export type Swatch = { id: string; name: string; hex: string };

export type Fill =
  | { kind: "solid"; color: Color }
  | { kind: "linear"; from: Color; to: Color; angle: number }
  | { kind: "radial"; from: Color; to: Color }
  | { kind: "photo"; index: number; photo?: string | null; overlay: Color; overlayOpacity: number }
  /** The template's original artwork, untouched (licensed overlay templates). */
  | { kind: "source" };

type Base = { id: string; name: string; role: Role; x: number; y: number; w: number; h: number; rotate: number; opacity: number; hidden: boolean };
export type BackgroundLayer = Base & { type: "background"; fill: Fill };
export type ShapeLayer = Base & { type: "shape"; shape: ShapeKind; fill: Color; fill2: Color | ""; stroke: Color; strokeWidth: number; radius: number };
export type TextLayer = Base & {
  /** A bundled font id, or "g:Family Name" for a Google Font matched from an uploaded design. color2 = bottom colour of gradient text. */
  type: "text"; text: string; font: FontId | GoogleFont; weight: number; italic: boolean; size: number; color: Color; color2?: Color;
  align: (typeof ALIGNS)[number]; vAlign: (typeof VALIGNS)[number]; lineHeight: number; letterSpacing: number;
  uppercase: boolean; strike: boolean; maxLines: number; autoFit: boolean; bg: Color | ""; radius: number; pad: number;
  /** Drawn lettering in the original design (no font reproduces it): a repaint can restyle it. */
  lettering?: boolean;
};
export type ImageLayer = Base & {
  type: "image"; slot: "product_photo" | "logo"; index: number; photo: string | null;
  fit: "cover" | "contain"; mask: Mask; radius: number; border: Color | ""; borderWidth: number; shadow: boolean;
};
export type QrLayer = Base & { type: "qr"; color: Color; bg: Color; value: string };
/**
 * A repainted region (image model output), stored as a PosterPatch and composited inside its box only.
 * It sits under the text layers, so prices, names and links stay exact. `kind` = what it replaced.
 */
export type PatchLayer = Base & { type: "patch"; patch: string; kind: "pixels" | "lettering"; prompt: string };
export type Layer = BackgroundLayer | ShapeLayer | TextLayer | ImageLayer | QrLayer | PatchLayer;
export type LayerType = Layer["type"];

/** `source`: the PosterTemplate id whose original artwork a "source" background shows. */
/** Character widths (em) for Google Fonts used by a document, keyed "Family|weight", for auto-fit. */
export type FontMetrics = Record<string, { w: Record<string, number>; avg: number }>;
export type PosterDoc = { v: 1; size: SizeKey; palette: Swatch[]; layers: Layer[]; source?: string | null; fonts?: FontMetrics };

/** What a seller brings to a template. Photos are LinkPhoto ids, in the order the seller chose. */
export type PosterData = {
  business_name: string; product_name: string; price: string; old_price: string; offer: string; cta: string; link: string; tagline: string;
  photos: string[]; logo: string | null;
  /** New words for other text layers (decoration role), by layer id. */
  extra?: Record<string, string>;
};

/* ── Colours ── */
export const HEX = /^#[0-9a-f]{6}$/i;
export function resolveColor(c: Color | "" | undefined, palette: Swatch[], fallback = "transparent"): string {
  if (!c) return fallback;
  if (c.startsWith("$")) return palette.find((s) => s.id === c.slice(1))?.hex ?? fallback;
  if (c === "transparent" || HEX.test(c)) return c;
  const short = c.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : fallback;
}

/* ── Normalisation: anything (AI output, an edit, a stored row) goes through here before it renders. ── */
const num = (v: unknown, d: number, lo = -Infinity, hi = Infinity) => { const n = typeof v === "string" ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const str = (v: unknown, d = "", max = 400) => (typeof v === "string" ? v.slice(0, max) : d);
const bool = (v: unknown, d = false) => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : d);
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const color = (v: unknown, d: Color): Color => { const s = str(v, "").trim(); return s === "transparent" || HEX.test(s) || /^\$[a-z0-9_-]{1,24}$/i.test(s) ? s.toLowerCase() : /^#[0-9a-f]{3}$/i.test(s) ? resolveColor(s, []) : d; };
const optColor = (v: unknown): Color | "" => (v === "" || v == null ? "" : color(v, ""));
export const newId = (prefix = "l") => `${prefix}${Math.random().toString(36).slice(2, 8)}`;

export function normalizeLayer(raw: unknown): Layer | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const type = pick(r.type, ["background", "shape", "text", "image", "qr", "patch"] as const, "shape");
  const base: Base = {
    id: str(r.id, "", 40).replace(/[^a-z0-9_-]/gi, "") || newId(),
    name: str(r.name, "", 60) || type,
    role: pick(r.role, ROLES, type === "image" ? "product_photo" : "decoration"),
    x: num(r.x, 0, -50, 150), y: num(r.y, 0, -50, 150), w: num(r.w, 100, 0.5, 200), h: num(r.h, 100, 0.5, 200),
    rotate: num(r.rotate, 0, -360, 360), opacity: num(r.opacity, 1, 0, 1), hidden: bool(r.hidden),
  };
  if (type === "background") {
    const f = (r.fill ?? {}) as Record<string, unknown>;
    const kind = pick(f.kind, ["solid", "linear", "radial", "photo", "source"] as const, "solid");
    const fill: Fill = kind === "source" ? { kind } : kind === "solid" ? { kind, color: color(f.color, "#ffffff") }
      : kind === "photo" ? { kind, index: num(f.index, 0, 0, 9), photo: str(f.photo, "", 40) || null, overlay: color(f.overlay, "#000000"), overlayOpacity: num(f.overlayOpacity, 0.25, 0, 1) }
      : kind === "linear" ? { kind, from: color(f.from, "#ffffff"), to: color(f.to, "#eeeeee"), angle: num(f.angle, 180, 0, 360) }
      : { kind, from: color(f.from, "#ffffff"), to: color(f.to, "#eeeeee") };
    return { ...base, type, role: "decoration", x: 0, y: 0, w: 100, h: 100, rotate: 0, fill };
  }
  if (type === "shape") return { ...base, type, shape: pick(r.shape, SHAPES, "rect"), fill: color(r.fill, "#000000"), fill2: optColor(r.fill2), stroke: color(r.stroke, "transparent"), strokeWidth: num(r.strokeWidth, 0, 0, 80), radius: num(r.radius, 0, 0, 2000) };
  if (type === "text") {
    const g = isGoogleFont(r.font);
    const font: FontId | GoogleFont = g ? (r.font as GoogleFont) : isFont(r.font) ? r.font : "inter";
    const weight = g ? Math.round(num(r.weight, 400, 100, 900) / 100) * 100 : snapWeight(font as FontId, num(r.weight, 400, 100, 900));
    const c2 = optColor(r.color2);
    return {
      ...base, type, text: str(r.text, "", 400), font, weight, italic: !g && bool(r.italic) && (FONTS[font as FontId].italic as readonly number[]).length > 0,
      size: num(r.size, 48, 8, 600), color: color(r.color, "#111111"), ...(c2 ? { color2: c2 } : {}), align: pick(r.align, ALIGNS, "left"), vAlign: pick(r.vAlign, VALIGNS, "middle"),
      lineHeight: num(r.lineHeight, 1.1, 0.7, 2.5), letterSpacing: num(r.letterSpacing, 0, -0.2, 1), uppercase: bool(r.uppercase), strike: bool(r.strike),
      maxLines: Math.round(num(r.maxLines, 2, 1, 12)), autoFit: bool(r.autoFit, true), bg: optColor(r.bg), radius: num(r.radius, 0, 0, 2000), pad: num(r.pad, 0, 0, 200),
      ...(bool(r.lettering) ? { lettering: true } : {}),
    };
  }
  if (type === "image") return {
    ...base, type, slot: pick(r.slot, ["product_photo", "logo"] as const, base.role === "logo" ? "logo" : "product_photo"), role: base.role === "logo" ? "logo" : "product_photo",
    index: Math.round(num(r.index, 0, 0, 9)), photo: str(r.photo, "", 40) || null, fit: pick(r.fit, ["cover", "contain"] as const, "cover"),
    mask: pick(r.mask, MASKS, "none"), radius: num(r.radius, 24, 0, 2000), border: optColor(r.border), borderWidth: num(r.borderWidth, 0, 0, 60), shadow: bool(r.shadow),
  };
  if (type === "patch") {
    const patch = str(r.patch, "", 40).replace(/[^a-z0-9]/gi, "");
    if (!patch) return null;
    return { ...base, type, role: "decoration", patch, kind: pick(r.kind, ["pixels", "lettering"] as const, "pixels"), prompt: str(r.prompt, "", 300), rotate: 0 };
  }
  return { ...base, type: "qr", role: "link", color: color(r.color, "#111111"), bg: color(r.bg, "#ffffff"), value: str(r.value, "", 300) };
}

export function normalizeDoc(raw: unknown): PosterDoc {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const palette = (Array.isArray(r.palette) ? r.palette : []).slice(0, 12).flatMap((s): Swatch[] => {
    const o = (s ?? {}) as Record<string, unknown>;
    const id = str(o.id, "", 24).replace(/[^a-z0-9_-]/gi, "");
    const hex = resolveColor(str(o.hex), [], "");
    return id && hex && hex !== "transparent" ? [{ id, name: str(o.name, id, 30), hex }] : [];
  });
  const layers = (Array.isArray(r.layers) ? r.layers : []).slice(0, 40).map(normalizeLayer).filter((l): l is Layer => !!l);
  const seen = new Set<string>();
  for (const l of layers) { while (seen.has(l.id)) l.id = newId(); seen.add(l.id); }
  // One background, always first.
  const bgs = layers.filter((l) => l.type === "background");
  const rest = layers.filter((l) => l.type !== "background");
  const bg = bgs[0] ?? (normalizeLayer({ type: "background", id: "bg", name: "Background", fill: { kind: "solid", color: palette[0] ? `$${palette[0].id}` : "#ffffff" } }) as Layer);
  const source = typeof r.source === "string" && /^[a-z0-9]{8,40}$/i.test(r.source) ? r.source : null;
  const fonts: FontMetrics = {};
  if (r.fonts && typeof r.fonts === "object") {
    for (const [k, v] of Object.entries(r.fonts as Record<string, { w?: Record<string, unknown>; avg?: unknown }>).slice(0, 20)) {
      if (!/^[A-Za-z0-9 ]{2,60}\|\d{3}$/.test(k) || !v?.w) continue;
      const w: Record<string, number> = {};
      for (const [c, n] of Object.entries(v.w)) if (/^\d{1,5}$/.test(c) && typeof n === "number" && n >= 0 && n < 4) w[c] = n;
      fonts[k] = { w, avg: typeof v.avg === "number" ? v.avg : 0.55 };
    }
  }
  return { v: 1, size: isSize(r.size) ? r.size : "square", palette, layers: [bg, ...rest], ...(source ? { source } : {}), ...(Object.keys(fonts).length ? { fonts } : {}) };
}

export function parseDoc(json: string): PosterDoc {
  try { return normalizeDoc(JSON.parse(json)); } catch { return normalizeDoc({}); }
}

export const emptyData = (): PosterData => ({ business_name: "", product_name: "", price: "", old_price: "", offer: "", cta: "", link: "", tagline: "", photos: [], logo: null });
