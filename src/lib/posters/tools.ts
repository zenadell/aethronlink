import "server-only";
import { colorDistance } from "./color";
import { normalizeDoc, type FontMetrics, type Layer, type PosterDoc, type SizeKey } from "./schema";

/**
 * Client for the Knotfy poster tools service (poster-tools/, free Hugging Face Space or local).
 * The service measures everything from the pixels: OCR lines and angles, a LaMa clean plate, and the
 * exact Google Font, weight, size, spacing and colours of each line. This file only assembles that
 * into a template; the vision draft contributes nothing but roles (which line is the price, etc.).
 */

type Typo = { family: string; weight: number; size: number; tracking: number; score: number; top: string; bottom: string; metrics?: { w: Record<string, number>; avg: number } };
type Line = { text: string; quad: number[][]; angle: number; ink?: string; tag?: string; center?: [number, number]; inkW?: number; inkH?: number; skip?: boolean; typo?: Typo | null };
type Box = { x: number; y: number; w: number; h: number };
type Result = { w: number; h: number; clean: string; lines: Line[]; logos: Box[]; timing: Record<string, number> };

/** Why the last call failed, in plain words for the admin screen ("" when it worked). */
export let lastToolsError = "";

export const toolsOn = () => !!process.env.POSTER_TOOLS_URL && !!process.env.POSTER_TOOLS_KEY;

/**
 * Two ways to reach the service:
 * - Gradio API (the free Hugging Face ZeroGPU Space, poster-tools/app.py): submit, then read the result stream.
 * - REST (self-hosted poster-tools/server.py): one POST. Used when POSTER_TOOLS_KIND=rest.
 * HF_TOKEN is only needed if the Space is private.
 */
export async function runTools(image: Buffer, logos: Box[]): Promise<Result | null> {
  if (!toolsOn()) return null;
  const base = process.env.POSTER_TOOLS_URL!.replace(/\/$/, "");
  const key = process.env.POSTER_TOOLS_KEY!;
  const auth: Record<string, string> = process.env.HF_TOKEN ? { Authorization: `Bearer ${process.env.HF_TOKEN}` } : {};
  lastToolsError = "";
  const signal = AbortSignal.timeout(280_000); // a sleeping free Space can take a minute or two to wake
  try {
    if (process.env.POSTER_TOOLS_KIND === "rest") {
      const res = await fetch(`${base}/ingest`, { method: "POST", signal, headers: { "Content-Type": "application/json", "x-poster-tools-key": key }, body: JSON.stringify({ image: image.toString("base64"), logos }) });
      if (!res.ok) { console.warn("[poster-tools]", res.status, (await res.text()).slice(0, 200)); return null; }
      return (await res.json()) as Result;
    }
    const submit = await fetch(`${base}/gradio_api/call/ingest`, { method: "POST", signal, headers: { "Content-Type": "application/json", ...auth }, body: JSON.stringify({ data: [image.toString("base64"), JSON.stringify(logos), key] }) });
    if (!submit.ok) { const t = (await submit.text()).slice(0, 200); console.warn("[poster-tools] submit", submit.status, t); lastToolsError = `the service answered ${submit.status}: ${t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 120)}`; return null; }
    const { event_id } = (await submit.json()) as { event_id: string };
    const stream = await (await fetch(`${base}/gradio_api/call/ingest/${event_id}`, { signal, headers: auth })).text();
    const event = [...stream.matchAll(/^event: (\w+)\ndata: (.*)$/gm)].pop();
    if (!event || event[1] !== "complete") { console.warn("[poster-tools] failed", stream.slice(-300)); lastToolsError = `the poster run failed: ${(event?.[2] ?? stream).slice(0, 160)}`; return null; }
    return JSON.parse((JSON.parse(event[2]) as string[])[0]) as Result;
  } catch (e) {
    console.warn("[poster-tools] unreachable", e);
    lastToolsError = (e as Error)?.name === "TimeoutError" ? "it took longer than 4½ minutes" : `couldn't reach it (${(e as Error)?.message ?? e})`;
    return null;
  }
}

/* Fuzzy text match (OCR can misread stylised letters: KNOW → KNOWD). Dice coefficient on letter pairs. */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function similarity(a: string, b: string) {
  const pairs = (s: string) => { const out: string[] = []; for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2)); return out; };
  const A = pairs(norm(a)), B = pairs(norm(b));
  if (!A.length || !B.length) return norm(a) === norm(b) ? 1 : 0;
  const pool = [...B];
  let hit = 0;
  for (const p of A) { const i = pool.indexOf(p); if (i >= 0) { hit++; pool.splice(i, 1); } }
  return (2 * hit) / (A.length + B.length);
}

/** Builds an overlay template on the clean plate. `draft` = the vision overlay draft (roles, logo slots, photo areas). */
export function buildFromTools(r: Result, draft: PosterDoc, size: SizeKey): { doc: PosterDoc; clean: Buffer; notes: string[] } {
  const S = 1080 / r.w; // canvas px per source px
  const pct = (v: number, of: number) => Math.round((v / of) * 10000) / 100;
  const draftText = draft.layers.filter((l) => l.type === "text");
  const used = new Set<string>();
  const notes: string[] = [];
  const fonts: FontMetrics = {};
  const texts: Record<string, unknown>[] = [];
  let n = 0;
  for (const ln of r.lines) {
    if (ln.skip || !ln.center || !ln.inkW || !ln.inkH) continue;
    n++;
    const keep = /^\d{1,2}:\d{2}$/.test(ln.text.trim()); // phone clock in a mock-up
    const match = draftText.map((l) => ({ l, s: Math.max(similarity(ln.text, l.text), ...l.text.split("\n").map((x) => similarity(ln.text, x))) })).sort((a, b) => b.s - a.s)[0];
    let role = match && match.s >= 0.5 ? match.l.role : "decoration";
    if (role !== "decoration" && used.has(role)) role = "decoration";
    if ((role === "price" || role === "old_price") && !/[₦$€£]|ngn|naira/i.test(ln.text)) role = "decoration";
    if (keep) role = "decoration";
    used.add(role);
    const caps = !/[a-z]/.test(ln.text);
    // A pixel match below 60% means drawn lettering or a custom wordmark: no font file reproduces it,
    // so keep the vision font and box-fitted sizing, and flag the line for review instead of guessing.
    const matched = ln.typo && ln.typo.score >= 0.6 && !ln.tag ? ln.typo : null;
    if (ln.typo && !matched && !ln.tag) notes.push(`"${ln.text.slice(0, 30)}" looks like custom lettering (best font match ${Math.round(ln.typo.score * 100)}%). Review it, or lock it as artwork.`);
    const t = matched;
    const display = ln.typo && !(ln.typo.score >= 0.6) && !ln.tag && ln.inkH * S >= 60; // drawn lettering: box hugs the ink
    let cx = ln.center[0], cy = ln.center[1], bw = ln.inkW + ln.inkH * (display ? 0.06 : 0.3), bh = ln.inkH * (display ? 1.04 : 1.5);
    if (ln.tag) {
      const xs = ln.quad.map((p) => p[0]), ys = ln.quad.map((p) => p[1]);
      bw = Math.max(...xs) - Math.min(...xs); bh = Math.max(...ys) - Math.min(...ys);
      cx = xs.reduce((a, b) => a + b, 0) / 4; cy = ys.reduce((a, b) => a + b, 0) / 4;
    }
    const top = ln.typo?.top ?? ln.ink ?? "#111111", bottom = ln.typo?.bottom ?? top;
    const gradient = !ln.tag && /^#[0-9a-f]{6}$/i.test(top) && /^#[0-9a-f]{6}$/i.test(bottom) && colorDistance(top, bottom) > 28;
    if (t?.metrics && Object.keys(t.metrics.w ?? {}).length) fonts[`${t.family}|${t.weight}`] = t.metrics;
    texts.push({
      type: "text", id: `t${n}`, name: ln.text.slice(0, 40) + (keep ? " (keep)" : ""), role, text: ln.text.trim(),
      font: t ? `g:${t.family}` : match?.l.type === "text" ? match.l.font : "inter", weight: t?.weight ?? (match?.l.type === "text" ? match.l.weight : 600),
      size: ln.tag ? Math.round(bh * S * 0.62) : t?.size ?? Math.round(ln.inkH * S / (caps ? 0.72 : 0.76)),
      color: ln.tag ? ln.ink : gradient ? top : ln.ink ?? top, ...(gradient ? { color2: bottom } : {}),
      letterSpacing: t?.tracking ?? 0, lineHeight: 1.1, uppercase: caps, maxLines: 1, autoFit: true, vAlign: "middle",
      align: ln.tag ? "center" : match?.l.type === "text" ? match.l.align : "left",
      bg: ln.tag ?? "", radius: 0, pad: 0, ...(ln.typo && !matched && !ln.tag && ln.inkH * S >= 60 ? { lettering: true } : {}), // only big display text can be drawn lettering
      rotate: (ln.tag && Math.abs(ln.angle) < 6) || Math.abs(ln.angle) <= 1.2 ? 0 : ln.angle,
      x: pct(cx - bw / 2, r.w), y: pct(cy - bh / 2, r.h), w: pct(bw, r.w), h: pct(bh, r.h),
    });
  }
  // Logo slots tightened to the erased pixels; photo areas kept (hidden until a seller swaps one in).
  const tight = [...r.logos];
  const images = draft.layers.filter((l) => l.type === "image").map((l) => (l.role === "logo" && tight.length ? { ...l, ...tight.shift()! } : l)) as Layer[];
  // Text that starts under a logo starts just after it; text on the same row never runs into its neighbour.
  for (const lg of images.filter((l) => l.role === "logo")) {
    for (const t of texts as Box[]) {
      const oy = Math.min(t.y + t.h, lg.y + lg.h) - Math.max(t.y, lg.y), right = lg.x + lg.w;
      if (oy > 0 && t.x < right && right < t.x + t.w && lg.x <= t.x + 1) { const g = lg.w * 0.25; t.w -= right + g - t.x; t.x = right + g; (t as Record<string, unknown>).align = "left"; }
    }
  }
  for (const a of texts as Box[]) for (const b of texts as Box[]) {
    if (a === b || b.x <= a.x + a.w * 0.5) continue;
    const ca = a.y + a.h / 2, cb = b.y + b.h / 2;
    if (b.y <= ca && ca <= b.y + b.h && a.y <= cb && cb <= a.y + a.h && a.x + a.w > b.x) a.w = Math.max(2, b.x - a.x - 0.8);
  }
  // A tag sitting inside a drawn headline (e.g. a green "YOUR" box) is part of that lettering, so a lettering
  // repaint redraws the headline as one piece instead of the plain tag covering it.
  const lettering = (texts as (Box & { lettering?: boolean })[]).filter((t) => t.lettering);
  if (lettering.length) {
    const u = { x0: Math.min(...lettering.map((t) => t.x)), y0: Math.min(...lettering.map((t) => t.y)), x1: Math.max(...lettering.map((t) => t.x + t.w)), y1: Math.max(...lettering.map((t) => t.y + t.h)) };
    for (const t of texts as (Box & { lettering?: boolean; bg?: string })[]) {
      const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
      if (!t.lettering && t.bg && cx > u.x0 && cx < u.x1 && cy > u.y0 && cy < u.y1) t.lettering = true;
    }
  }
  const doc = normalizeDoc({ v: 1, size, palette: [], fonts, layers: [{ type: "background", id: "bg", name: "Original artwork (text removed)", fill: { kind: "source" } }, ...images, ...texts] });
  notes.unshift(`Measured from the pixels in ${r.timing?.total ?? "?"}s: OCR + LaMa clean plate + Google Font matching. Only the words and logo change.`);
  return { doc, clean: Buffer.from(r.clean, "base64"), notes };
}
