/* eslint-disable @next/next/no-img-element -- Satori draws <img>, not next/image */
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { db } from "../db";
import { fitText, metricFor } from "./measure";
import { fontLabel, FONTS, isGoogleFont, resolveColor, SIZES, type FontId, type ImageLayer, type Layer, type PosterDoc, type ShapeLayer, type SizeKey, type TextLayer } from "./schema";

/**
 * Renders a poster document to PNG with Satori (next/og). Free, deterministic, no AI.
 * Every layer is absolutely positioned on a 1080-wide canvas (scaled for previews).
 */

/* ── Fonts: only the ones a poster uses are loaded, plus Inter for missing glyphs (₦). ── */
const FONT_DIR = path.join(process.cwd(), "src/lib/posters/fonts");
const fontCache = new Map<string, Promise<Buffer | null>>();
const loadFile = (f: string) => {
  if (!fontCache.has(f)) fontCache.set(f, readFile(path.join(FONT_DIR, f)).catch(() => null));
  return fontCache.get(f)!;
};
type FontOpt = { name: string; data: Buffer; weight: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900; style: "normal" | "italic" };

/** Google Fonts matched from an uploaded design: fetched as TTF from the free CSS API and kept in memory. */
const googleCache = new Map<string, Promise<Buffer | null>>();
function googleFont(family: string, weight: number): Promise<Buffer | null> {
  const key = `${family}|${weight}`;
  if (!googleCache.has(key)) {
    googleCache.set(key, (async () => {
      try {
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@${weight}`, { headers: { "User-Agent": "curl/8" }, next: { revalidate: 604800 } })).text();
        const url = css.match(/url\((https:\/\/[^)]+\.ttf)\)/)?.[1];
        if (!url) return null;
        return Buffer.from(await (await fetch(url, { next: { revalidate: 604800 } })).arrayBuffer());
      } catch { googleCache.delete(key); return null; }
    })());
  }
  return googleCache.get(key)!;
}

async function fontsFor(doc: PosterDoc): Promise<FontOpt[]> {
  const want = new Map<string, { font: FontId; weight: number; italic: boolean }>();
  const add = (font: FontId, weight: number, italic: boolean) => want.set(`${font}-${weight}-${italic}`, { font, weight, italic });
  add("inter", 400, false); add("inter", 800, false);
  const google = new Map<string, { family: string; weight: number }>();
  for (const l of doc.layers) {
    if (l.type !== "text" || l.hidden) continue;
    if (isGoogleFont(l.font)) google.set(`${l.font}|${l.weight}`, { family: l.font.slice(2), weight: l.weight });
    else add(l.font, l.weight, l.italic);
  }
  const out: FontOpt[] = [];
  for (const { family, weight } of google.values()) {
    const data = await googleFont(family, weight);
    if (data) out.push({ name: family, data, weight: weight as FontOpt["weight"], style: "normal" });
  }
  for (const { font, weight, italic } of want.values()) {
    for (const sub of ["latin", "latin-ext"]) {
      const data = await loadFile(`${font}-${sub}-${weight}-${italic ? "italic" : "normal"}.woff`);
      if (data) out.push({ name: FONTS[font].label + (sub === "latin-ext" ? " Ext" : ""), data, weight: weight as FontOpt["weight"], style: italic ? "italic" : "normal" });
    }
  }
  return out;
}

/* ── Photos: LinkPhoto ids → data URLs. ── */
async function photosFor(doc: PosterDoc): Promise<Map<string, string>> {
  const ids = new Set<string>();
  for (const l of doc.layers) {
    if (l.hidden) continue;
    if (l.type === "image" && l.photo) ids.add(l.photo);
    if (l.type === "background" && l.fill.kind === "photo" && l.fill.photo) ids.add(l.fill.photo);
  }
  if (!ids.size) return new Map();
  const rows = await db.linkPhoto.findMany({ where: { id: { in: [...ids].slice(0, 8) } }, select: { id: true, data: true } });
  return new Map(rows.map((r) => { const b = Buffer.from(r.data); return [r.id, `data:${b[0] === 0x89 && b[1] === 0x50 ? "image/png" : "image/jpeg"};base64,${b.toString("base64")}`]; }));
}

async function qrFor(doc: PosterDoc): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const l of doc.layers) {
    if (l.type !== "qr" || l.hidden) continue;
    const value = l.value || "https://knotfy.com";
    const svg = await QRCode.toString(value.startsWith("http") ? value : `https://${value}`, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: resolveColor(l.color, doc.palette, "#111111"), light: resolveColor(l.bg, doc.palette, "#ffffff") } });
    out.set(l.id, `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`);
  }
  return out;
}

/* ── Shapes drawn as SVG paths on a 100×100 box, stretched to the layer. ── */
function polygon(points: number, outer: number, inner: number) {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(" L")} Z`;
}
const PATHS: Partial<Record<ShapeLayer["shape"], string>> = {
  triangle: "M50 0 L100 100 L0 100 Z",
  burst: polygon(18, 50, 41),
  star: polygon(5, 50, 21),
  blob: "M52 2 C74 1 95 16 98 40 C101 63 88 90 64 97 C41 104 12 92 4 68 C-4 44 9 17 30 7 C37 4 44 2 52 2 Z",
  wave: "M0 34 C18 14 34 14 50 30 C66 46 82 46 100 26 L100 100 L0 100 Z",
};

const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;
const placeholderSvg = (fg: string) => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${fg}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l-1 12H7z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>`).toString("base64")}`;

/** Satori rejects undefined CSS values, so optional ones are dropped. */
const css = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "")) as React.CSSProperties;

type Ctx = { doc: PosterDoc; W: number; H: number; s: number; photos: Map<string, string>; qr: Map<string, string>; source?: string | null; patches: Map<string, string> };

/** Repainted regions (PosterPatch rows): PNGs with soft edges, drawn only inside their box. */
async function patchesFor(doc: PosterDoc): Promise<Map<string, string>> {
  const ids = doc.layers.flatMap((l) => (l.type === "patch" && !l.hidden ? [l.patch] : []));
  if (!ids.length) return new Map();
  const rows = await db.posterPatch.findMany({ where: { id: { in: ids.slice(0, 12) } }, select: { id: true, data: true } });
  return new Map(rows.map((r) => [r.id, `data:image/png;base64,${Buffer.from(r.data).toString("base64")}`]));
}

/** Original artwork for licensed overlay templates (cached: it never changes for a template id). */
const sourceCache = new Map<string, string | null>();
async function sourceFor(doc: PosterDoc, original = false): Promise<string | null> {
  const bg = doc.layers.find((l) => l.type === "background");
  if (!doc.source || bg?.type !== "background" || bg.fill.kind !== "source") return null;
  const key = `${doc.source}:${original ? "o" : "c"}`;
  if (sourceCache.has(key)) return sourceCache.get(key)!;
  const t = await db.posterTemplate.findUnique({ where: { id: doc.source }, select: { sourceImage: true, cleanImage: true } });
  // Normal renders use the clean plate (old words erased); the repaint engine can ask for the untouched upload.
  const raw = original ? t?.sourceImage ?? t?.cleanImage : t?.cleanImage ?? t?.sourceImage;
  const b = raw ? Buffer.from(raw) : null;
  const mime = b && b[0] === 0x89 && b[1] === 0x50 ? "image/png" : "image/jpeg";
  const url = b ? `data:${mime};base64,${b.toString("base64")}` : null;
  if (sourceCache.size > 50) sourceCache.clear();
  sourceCache.set(key, url);
  return url;
}

function box(l: Layer, c: Ctx) {
  const left = (l.x / 100) * c.W, top = (l.y / 100) * c.H, width = (l.w / 100) * c.W, height = (l.h / 100) * c.H;
  return { left, top, width, height, style: { position: "absolute" as const, left, top, width, height, display: "flex", opacity: l.opacity, ...(l.rotate ? { transform: `rotate(${l.rotate}deg)` } : {}) } };
}
const col = (c: string, ctx: Ctx, fb = "transparent") => resolveColor(c, ctx.doc.palette, fb);

/** Splits a line into runs the font can draw and runs it can't (e.g. ₦ in Poppins), which fall back to Inter. */
function runs(line: string, l: TextLayer, fonts?: PosterDoc["fonts"]) {
  const m = metricFor(l.font, l.weight, l.italic, fonts);
  const out: { text: string; fallback: boolean }[] = [];
  for (const ch of line) {
    const fallback = ch !== " " && (ch.codePointAt(0) ?? 0) > 0xff && (l.font === "inter" || m.w[String(ch.codePointAt(0))] === undefined);
    const last = out[out.length - 1];
    if (last && last.fallback === fallback) last.text += ch; else out.push({ text: ch, fallback });
  }
  return out;
}

function TextEl({ l, c }: { l: TextLayer; c: Ctx }) {
  const b = box(l, c);
  const fit = fitText({ ...l, text: l.text.replace(EMOJI, "").trim() }, b.width, b.height, c.s, c.doc.fonts);
  const family = fontLabel(l.font);
  const families = isGoogleFont(l.font) ? `"${family}", "Inter", "Inter Ext"` : `"${family}", "${family} Ext", "Inter", "Inter Ext"`;
  // Gradient text (e.g. a silver headline): the colour runs top to bottom inside the letters.
  const paint = l.color2 ? { backgroundImage: `linear-gradient(180deg, ${col(l.color, c, "#111111")}, ${col(l.color2, c, "#111111")})`, backgroundClip: "text" as const, color: "transparent" } : { color: col(l.color, c, "#111111") };
  const lh = fit.size * l.lineHeight;
  const align = l.align === "center" ? "center" : l.align === "right" ? "flex-end" : "flex-start";
  return (
    <div style={css({ ...b.style, flexDirection: "column", justifyContent: l.vAlign === "top" ? "flex-start" : l.vAlign === "bottom" ? "flex-end" : "center", alignItems: align, padding: l.pad * c.s, overflow: "hidden", background: l.bg ? col(l.bg, c) : undefined, borderRadius: l.radius * c.s })}>
      {fit.lines.map((line, i) => (
        <div key={i} style={{ display: "flex", height: lh, alignItems: "center", whiteSpace: "nowrap", fontFamily: families, fontWeight: l.weight, fontStyle: l.italic ? "italic" : "normal", fontSize: fit.size, letterSpacing: `${l.letterSpacing}em`, ...paint, ...(l.strike ? { textDecoration: "line-through" } : {}) }}>{runs(line || " ", l, c.doc.fonts).map((r, j) => r.fallback ? <span key={j} style={{ fontFamily: "Inter Ext" }}>{r.text}</span> : <span key={j}>{r.text}</span>)}</div>
      ))}
    </div>
  );
}

function ShapeEl({ l, c }: { l: ShapeLayer; c: Ctx }) {
  const b = box(l, c);
  const fill = col(l.fill, c, "#000000");
  const stroke = l.stroke && l.strokeWidth ? `${l.strokeWidth * c.s}px solid ${col(l.stroke, c)}` : undefined;
  const path = PATHS[l.shape];
  if (path) {
    return (
      <div style={b.style}>
        <svg width={b.width} height={b.height} viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d={path} fill={fill} stroke={l.strokeWidth ? col(l.stroke, c) : "none"} strokeWidth={l.strokeWidth ? (l.strokeWidth * 100) / Math.max(1, Math.min(b.width, b.height) / c.s) : 0} />
        </svg>
      </div>
    );
  }
  if (l.shape === "ring") {
    const sw = (l.strokeWidth || Math.max(4, Math.min(b.width, b.height) / c.s / 14)) * c.s;
    return <div style={{ ...b.style, borderRadius: "50%", border: `${sw}px solid ${fill}` }} />;
  }
  const radius = l.shape === "ellipse" ? "50%" : l.radius * c.s;
  return <div style={css({ ...b.style, borderRadius: radius, border: stroke, background: l.fill2 ? undefined : fill, backgroundImage: l.fill2 ? `linear-gradient(180deg, ${fill}, ${col(l.fill2, c)})` : undefined })} />;
}

function ImageEl({ l, c }: { l: ImageLayer; c: Ctx }) {
  const b = box(l, c);
  const src = l.photo ? c.photos.get(l.photo) : undefined;
  const r = l.radius * c.s;
  const radius = l.mask === "circle" ? "50%" : l.mask === "pill" ? 9999 : l.mask === "rounded" ? r : l.mask === "arch" ? `${b.width / 2}px ${b.width / 2}px ${r}px ${r}px` : 0;
  return (
    <div style={css({ ...b.style, overflow: "hidden", borderRadius: radius, border: l.border && l.borderWidth ? `${l.borderWidth * c.s}px solid ${col(l.border, c)}` : undefined, boxShadow: l.shadow ? `0 ${18 * c.s}px ${40 * c.s}px rgba(0,0,0,.28)` : undefined, alignItems: "center", justifyContent: "center", background: src ? (l.fit === "contain" ? "transparent" : "#e9e5dc") : l.slot === "logo" ? "#ffffff" : "#e7e3da" })}>
      {src
        ? <img src={src} width={b.width} height={b.height} style={{ objectFit: l.fit, width: "100%", height: "100%" }} alt="" />
        : l.slot === "logo"
          ? <div style={{ display: "flex", fontSize: Math.max(10, b.width * 0.22), fontWeight: 800, color: "#9b968c", fontFamily: "Inter" }}>LOGO</div>
          : <img src={placeholderSvg("#a8a296")} width={Math.min(b.width, b.height) * 0.36} height={Math.min(b.width, b.height) * 0.36} alt="" />}
    </div>
  );
}

function LayerEl({ l, c }: { l: Layer; c: Ctx }) {
  if (l.hidden) return null;
  if (l.type === "text") return <TextEl l={l} c={c} />;
  if (l.type === "shape") return <ShapeEl l={l} c={c} />;
  if (l.type === "image") return <ImageEl l={l} c={c} />;
  if (l.type === "qr") {
    const b = box(l, c);
    const side = Math.min(b.width, b.height);
    return <div style={{ ...b.style, alignItems: "center", justifyContent: "center" }}><img src={c.qr.get(l.id)} width={side} height={side} alt="" /></div>;
  }
  if (l.type === "patch") {
    const src = c.patches.get(l.patch);
    if (!src) return null;
    const b = box(l, c);
    return <div style={b.style}><img src={src} width={b.width} height={b.height} style={{ width: "100%", height: "100%" }} alt="" /></div>;
  }
  return null;
}

function Background({ c }: { c: Ctx }) {
  const bg = c.doc.layers.find((l) => l.type === "background");
  if (!bg || bg.type !== "background") return null;
  const f = bg.fill;
  const style = { position: "absolute" as const, left: 0, top: 0, width: c.W, height: c.H, display: "flex" };
  if (f.kind === "solid") return <div style={{ ...style, background: col(f.color, c, "#ffffff") }} />;
  if (f.kind === "linear") return <div style={{ ...style, backgroundImage: `linear-gradient(${f.angle}deg, ${col(f.from, c, "#ffffff")}, ${col(f.to, c, "#eeeeee")})` }} />;
  if (f.kind === "radial") return <div style={{ ...style, backgroundImage: `radial-gradient(circle at 50% 40%, ${col(f.from, c, "#ffffff")}, ${col(f.to, c, "#eeeeee")})` }} />;
  if (f.kind === "source") return <div style={{ ...style, background: "#111111" }}>{c.source && <img src={c.source} width={c.W} height={c.H} style={{ objectFit: "cover" }} alt="" />}</div>;
  const src = f.photo ? c.photos.get(f.photo) : undefined;
  return (
    <div style={{ ...style, background: "#d9d4ca" }}>
      {src && <img src={src} width={c.W} height={c.H} style={{ objectFit: "cover" }} alt="" />}
      <div style={{ ...style, background: col(f.overlay, c, "#000000"), opacity: f.overlayOpacity }} />
    </div>
  );
}

export function PosterElement({ c }: { c: Ctx }) {
  return (
    <div style={{ width: c.W, height: c.H, display: "flex", position: "relative", overflow: "hidden", background: "#ffffff", fontFamily: "Inter" }}>
      <Background c={c} />
      {c.doc.layers.filter((l) => l.type !== "background").map((l) => <LayerEl key={l.id} l={l} c={c} />)}
    </div>
  );
}

/** `original`: draw licensed artwork as uploaded (with its old lettering) instead of the clean plate. */
export async function renderPoster(doc: PosterDoc, opts: { size?: SizeKey; scale?: number; headers?: Record<string, string>; original?: boolean } = {}) {
  const size = opts.size ?? doc.size;
  const s = Math.min(1, Math.max(0.2, opts.scale ?? 1));
  const W = Math.round(SIZES[size].w * s), H = Math.round(SIZES[size].h * s);
  const [fonts, photos, qr, source, patches] = await Promise.all([fontsFor(doc), photosFor(doc), qrFor(doc), sourceFor(doc, opts.original), patchesFor(doc)]);
  return new ImageResponse(<PosterElement c={{ doc, W, H, s, photos, qr, source, patches }} />, { width: W, height: H, fonts, headers: opts.headers });
}
