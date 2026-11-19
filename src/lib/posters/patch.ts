/**
 * Filling and editing posters. Both are pure functions on the JSON document, shared by the server
 * and the browser: the AI only ever chooses words and small layer changes, never pixels.
 */
import { luminance } from "./color";
import { normalizeDoc, normalizeLayer, resolveColor, TEXT_ROLES, type Layer, type PosterData, type PosterDoc, type TextRole } from "./schema";

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/**
 * Puts the seller's details into the role layers and touches nothing else: colours, positions,
 * fonts, sizes and decorations stay exactly as designed. Text auto-fits at render time.
 */
export function fillDoc(doc: PosterDoc, d: PosterData): PosterDoc {
  const out = clone(doc);
  const photoAt = (i: number) => (d.photos.length ? d.photos[i] ?? d.photos[i % d.photos.length] : null);
  for (const l of out.layers) {
    if (l.type === "text" && d.extra?.[l.id]?.trim()) {
      l.text = d.extra[l.id].trim();
    } else if (l.type === "text" && (TEXT_ROLES as readonly string[]).includes(l.role)) {
      const v = d[l.role as TextRole]?.trim();
      if (v) { l.text = v; if (l.role === "old_price") l.hidden = false; }
      else if (l.role === "old_price") l.hidden = true; // never show a made-up old price
    } else if (l.type === "image") {
      l.photo = l.slot === "logo" ? d.logo : photoAt(l.index);
      if (l.slot === "logo" && !d.logo) l.hidden = true;
    } else if (l.type === "background" && l.fill.kind === "photo") {
      l.fill.photo = photoAt(l.fill.index);
    } else if (l.type === "qr" && d.link) {
      l.value = d.link;
    }
  }
  return out;
}

/* ── Edits ── */
export type Op = { op: "set" | "remove" | "add" | "move" | "palette"; layer: string; field: string; value: string };
export type PatchCtx = { photos: string[]; logo: string | null };

const NUM = new Set(["x", "y", "w", "h", "rotate", "opacity", "size", "weight", "letterSpacing", "lineHeight", "maxLines", "radius", "strokeWidth", "pad", "borderWidth", "index"]);
const BOOL = new Set(["hidden", "italic", "uppercase", "strike", "autoFit", "shadow"]);
const PLAIN = new Set(["text", "name", "align", "vAlign", "font", "shape", "mask", "fit", "role", "color", "bg", "fill", "fill2", "stroke", "border", "value"]);

/** Finds a layer by id, then by role, then by a word in its name ("badge"). */
export function findLayer(doc: PosterDoc, ref: string): Layer | undefined {
  const r = ref.trim().toLowerCase();
  if (!r) return undefined;
  return doc.layers.find((l) => l.id.toLowerCase() === r)
    ?? doc.layers.find((l) => l.role === r && !l.hidden) ?? doc.layers.find((l) => l.role === r)
    ?? (r === "background" || r === "bg" ? doc.layers.find((l) => l.type === "background") : undefined)
    ?? doc.layers.find((l) => l.name.toLowerCase().includes(r));
}

function setField(l: Layer, field: string, value: string, ctx: PatchCtx): boolean {
  const rec = l as unknown as Record<string, unknown>;
  if (l.type === "background") {
    const f = l.fill;
    if (field === "color" || field === "fill") { l.fill = { kind: "solid", color: value }; return true; }
    if (field === "from" || field === "to") {
      const from = f.kind === "linear" || f.kind === "radial" ? f.from : f.kind === "solid" ? f.color : "#ffffff";
      const to = f.kind === "linear" || f.kind === "radial" ? f.to : from;
      l.fill = { kind: f.kind === "radial" ? "radial" : "linear", from: field === "from" ? value : from, to: field === "to" ? value : to, angle: f.kind === "linear" ? f.angle : 180 } as typeof l.fill;
      return true;
    }
    if (field === "angle" && f.kind === "linear") { f.angle = Number(value); return true; }
    if (field === "photo") { const i = Math.max(0, Math.round(Number(value)) - 1); l.fill = { kind: "photo", index: i, photo: ctx.photos[i] ?? null, overlay: "#000000", overlayOpacity: 0.3 }; return true; }
    if ((field === "overlay" || field === "overlayOpacity") && f.kind === "photo") { (f as Record<string, unknown>)[field] = field === "overlay" ? value : Number(value); return true; }
    return false;
  }
  if (field === "photo" && l.type === "image") {
    // "use my second photo" → value "2". A raw photo id is accepted too.
    const n = Number(value);
    if (Number.isInteger(n) && n >= 1) { const id = ctx.photos[n - 1]; if (!id) return false; l.photo = id; l.index = n - 1; return true; }
    if (ctx.photos.includes(value) || value === ctx.logo) { l.photo = value; return true; }
    return false;
  }
  if (NUM.has(field)) { const n = Number(value); if (!Number.isFinite(n)) return false; rec[field] = n; return true; }
  if (BOOL.has(field)) { rec[field] = value === "true" || value === "1" || value === "yes"; return true; }
  if (PLAIN.has(field)) { rec[field] = value; return true; }
  return false;
}

/** Applies ops in order. Unknown layers or fields are skipped, never fatal. Returns a normalised document. */
export function applyOps(doc: PosterDoc, ops: Op[], ctx: PatchCtx): { doc: PosterDoc; applied: number; skipped: Op[] } {
  const d = clone(doc);
  let applied = 0;
  const skipped: Op[] = [];
  for (const o of ops.slice(0, 40)) {
    let ok = false;
    if (o.op === "palette") {
      const s = d.palette.find((p) => p.id === o.field || p.name.toLowerCase() === o.field.toLowerCase());
      if (s && /^#[0-9a-f]{6}$/i.test(o.value)) { s.hex = o.value.toLowerCase(); ok = true; }
    } else if (o.op === "add") {
      try {
        const props = JSON.parse(o.value || "{}") as Record<string, unknown>;
        const l = normalizeLayer({ ...props, type: props.type ?? o.field, id: o.layer || props.id });
        if (l && l.type !== "background") {
          if (l.type === "image" && l.slot === "product_photo" && !l.photo) l.photo = ctx.photos[l.index] ?? ctx.photos[0] ?? null;
          if (l.type === "image" && l.slot === "logo") l.photo = ctx.logo;
          d.layers.push(l); ok = true;
        }
      } catch { /* bad JSON from the model: skip */ }
    } else {
      const l = findLayer(d, o.layer);
      if (l && o.op === "remove" && l.type !== "background") { d.layers = d.layers.filter((x) => x !== l); ok = true; }
      else if (l && o.op === "move") {
        const from = d.layers.indexOf(l);
        const to = o.value === "front" ? d.layers.length - 1 : o.value === "back" ? 1 : o.value === "up" ? from + 1 : o.value === "down" ? from - 1 : Number(o.value);
        if (l.type !== "background" && Number.isFinite(to)) { d.layers.splice(from, 1); d.layers.splice(Math.min(d.layers.length, Math.max(1, to)), 0, l); ok = true; }
      } else if (l && o.op === "set") ok = setField(l, o.field, o.value, ctx);
    }
    if (ok) applied++; else skipped.push(o);
  }
  const out = normalizeDoc(d);
  const moved = new Set(ops.filter((o) => o.op === "set" && ["x", "y", "w", "h"].includes(o.field)).map((o) => findLayer(out, o.layer)?.id).filter((id): id is string => !!id));
  if (applied) { resolveOverlaps(out, moved); keepReadable(doc, out, moved); }
  return { doc: out, applied, skipped };
}

/* ── Guards that keep an edited poster clean, whatever the model returned. ── */
type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** A text layer moved onto other text is nudged to the nearest free spot below or above it. */
function resolveOverlaps(doc: PosterDoc, moved: Set<string>) {
  for (const id of moved) {
    const m = doc.layers.find((l) => l.id === id);
    if (!m || m.type !== "text") continue;
    for (let pass = 0; pass < 4; pass++) {
      const hit = doc.layers.find((t) => t !== m && t.type === "text" && !t.hidden && overlap(m, t) > 0.15 * Math.min(m.w * m.h, t.w * t.h));
      if (!hit) break;
      const below = hit.y + hit.h + 0.8, above = hit.y - m.h - 0.8;
      m.y = below + m.h <= 99 && (m.y >= hit.y || above < 1) ? below : Math.max(1, above);
    }
  }
}

const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/** The colour behind a layer's centre: solid shapes, text boxes and the background. Photos are unknown (null). */
function behind(doc: PosterDoc, l: Layer): string | null {
  const i = doc.layers.indexOf(l), cx = l.x + l.w / 2, cy = l.y + l.h / 2;
  for (let j = i - 1; j >= 0; j--) {
    const u = doc.layers[j];
    if (u.hidden) continue;
    if (u.type === "background") {
      const f = u.fill;
      return f.kind === "solid" ? resolveColor(f.color, doc.palette) : f.kind === "photo" || f.kind === "source" ? null : resolveColor(f.from, doc.palette);
    }
    if (cx < u.x || cx > u.x + u.w || cy < u.y || cy > u.y + u.h) continue;
    if (u.type === "image" || u.type === "qr" || u.type === "patch") return null;
    if (u.type === "text") { if (u.bg) return resolveColor(u.bg, doc.palette); continue; }
    if (u.shape !== "ring" && u.shape !== "line" && u.opacity > 0.6) return resolveColor(u.fill, doc.palette);
  }
  return null;
}

/** If an edit made text hard to read (a new background, a move), switch it to the palette colour or black/white that reads best. */
function keepReadable(before: PosterDoc, after: PosterDoc, moved: Set<string>) {
  for (const l of after.layers) {
    if (l.type !== "text" || l.hidden) continue;
    const ground = l.bg ? resolveColor(l.bg, after.palette) : behind(after, l);
    const fg = resolveColor(l.color, after.palette);
    if (!ground || ground === "transparent" || fg === "transparent" || contrast(fg, ground) >= 2.6) continue;
    const prev = before.layers.find((x) => x.id === l.id);
    if (prev?.type === "text" && !moved.has(l.id)) {
      const pg = prev.bg ? resolveColor(prev.bg, before.palette) : behind(before, prev);
      if (pg && pg !== "transparent" && contrast(resolveColor(prev.color, before.palette), pg) < 2.6) continue; // designed that way
    }
    const options = [...after.palette.map((s) => `$${s.id}`), "#ffffff", "#111111"];
    const score = (c: string) => contrast(resolveColor(c, after.palette), ground);
    l.color = options.reduce((best, c) => (score(c) > score(best) ? c : best), options[0]);
    // Prefer an on-brand swatch when it reads well; otherwise plain black or white.
    const brand = options.slice(0, -2).filter((c) => score(c) >= 4.5).sort((a, b) => score(b) - score(a))[0];
    if (brand) l.color = brand;
  }
}

/** A short, model-friendly description of a document (what the AI edits against). */
export function describeDoc(doc: PosterDoc) {
  return {
    size: doc.size,
    palette: doc.palette.map((s) => ({ id: s.id, name: s.name, hex: s.hex })),
    layers: doc.layers.map((l, i) => {
      const box = { x: Math.round(l.x), y: Math.round(l.y), w: Math.round(l.w), h: Math.round(l.h) };
      const common = { order: i, id: l.id, type: l.type, role: l.role, name: l.name, ...(l.type === "background" ? {} : box), ...(l.hidden ? { hidden: true } : {}) };
      if (l.type === "text") return { ...common, text: l.text, font: l.font, size: l.size, weight: l.weight, color: l.color, bg: l.bg || undefined, align: l.align, ...(l.lettering ? { lettering: true } : {}) };
      if (l.type === "patch") return { ...common, repainted: l.prompt };
      if (l.type === "shape") return { ...common, shape: l.shape, fill: l.fill, stroke: l.stroke !== "transparent" ? l.stroke : undefined };
      if (l.type === "image") return { ...common, slot: l.slot, photoIndex: l.index + 1, mask: l.mask };
      if (l.type === "background") return { ...common, fill: l.fill.kind === "photo" ? { kind: "photo", photo: l.fill.index + 1 } : l.fill };
      return common;
    }),
  };
}
