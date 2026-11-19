import metrics from "./metrics.json";
import { isGoogleFont, type FontId, type FontMetrics, type GoogleFont, type TextLayer } from "./schema";

/**
 * Text fitting from real glyph advance widths (scripts/poster-font-metrics.py), so text is wrapped
 * and shrunk before Satori draws it. Lines are then drawn one per row with no wrapping, which means
 * nothing can spill out of its box: it either fits, shrinks, or is clamped with an ellipsis.
 */
type M = { avg: number; w: Record<string, number> };
const TABLE = metrics as Record<string, M>;
const SAFETY = 1.04; // kerning/hinting slack

export function metricFor(font: FontId | GoogleFont, weight: number, italic: boolean, fonts?: FontMetrics): M {
  if (isGoogleFont(font)) return fonts?.[`${font.slice(2)}|${weight}`] ?? TABLE["inter-400-normal"];
  return TABLE[`${font}-${weight}-${italic ? "italic" : "normal"}`] ?? TABLE[`${font}-${weight}-normal`] ?? TABLE["inter-400-normal"];
}

export function textWidth(s: string, m: M, size: number, letterSpacing: number) {
  let w = 0;
  for (const ch of s) w += m.w[String(ch.codePointAt(0))] ?? (ch === "₦" ? 0.75 : /\p{Extended_Pictographic}/u.test(ch) ? 1.15 : m.avg);
  return (w * size + Math.max(0, [...s].length - 1) * letterSpacing * size) * SAFETY;
}

/** Greedy word wrap that also breaks words longer than a line. Honours explicit line breaks. */
export function wrap(text: string, m: M, size: number, ls: number, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = "";
    for (let word of words) {
      const tryLine = line ? `${line} ${word}` : word;
      if (textWidth(tryLine, m, size, ls) <= maxW) { line = tryLine; continue; }
      if (line) { out.push(line); line = ""; }
      while (textWidth(word, m, size, ls) > maxW && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && textWidth(word.slice(0, cut), m, size, ls) > maxW) cut--;
        out.push(word.slice(0, cut)); word = word.slice(cut);
      }
      line = word;
    }
    out.push(line);
  }
  return out.length ? out : [""];
}

function ellipsize(s: string, m: M, size: number, ls: number, maxW: number) {
  if (textWidth(s, m, size, ls) <= maxW) return s;
  let t = s;
  while (t.length > 1 && textWidth(`${t}…`, m, size, ls) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Returns the font size (px) and lines to draw inside a box of boxW × boxH px. */
export function fitText(l: TextLayer, boxW: number, boxH: number, scale: number, fonts?: FontMetrics): { size: number; lines: string[]; clamped: boolean } {
  const m = metricFor(l.font, l.weight, l.italic, fonts);
  const content = (l.uppercase ? l.text.toUpperCase() : l.text).trim();
  const pad = l.pad * scale;
  const innerW = Math.max(4, boxW - pad * 2);
  const innerH = Math.max(4, boxH - pad * 2);
  let size = l.size * scale;
  const min = Math.max(7 * scale, size * 0.28);
  let lines = wrap(content, m, size, l.letterSpacing, innerW);
  const fits = (ls: string[], s: number) => ls.length <= l.maxLines && ls.length * s * l.lineHeight <= innerH * 1.04;
  while (!fits(lines, size) && l.autoFit && size > min) {
    size = Math.max(min, size * 0.94);
    lines = wrap(content, m, size, l.letterSpacing, innerW);
  }
  if (fits(lines, size)) return { size, lines, clamped: false };
  const keep = Math.max(1, Math.min(l.maxLines, Math.floor(innerH / (size * l.lineHeight)) || 1));
  const shown = lines.slice(0, keep);
  if (lines.length > keep) shown[keep - 1] = ellipsize(`${shown[keep - 1]} ${lines.slice(keep).join(" ")}`, m, size, l.letterSpacing, innerW);
  return { size, lines: shown, clamped: true };
}
