import "server-only";
import * as z from "zod/v4";
import { askJSON } from "../ai";
import { colorDistance, hexToHsl, hslToHex } from "./color";
import { CATEGORIES, FONT_IDS, fontLabel, FONTS, isGoogleFont, HEX, newId, normalizeDoc, ROLES, SHAPES, snapWeight, type Category, type FontId, type Layer, type PosterDoc, type SizeKey } from "./schema";

/**
 * Ingest: one vision call turns a flat reference image into a layered template draft.
 * It runs once per upload (admin only); sellers never trigger it.
 */

const FONT_GUIDE: Record<FontId, string> = {
  inter: "neutral modern grotesk sans (Helvetica/Arial-like)",
  "space-grotesk": "quirky techy grotesk sans",
  poppins: "round geometric sans (Futura/Avenir/Poppins-like)",
  montserrat: "wide geometric sans, very common on Canva",
  "playfair-display": "high-contrast elegant fashion serif (Didot/Bodoni-like)",
  "dm-serif-display": "bold soft display serif",
  fraunces: "warm old-style serif",
  "bebas-neue": "tall condensed all-caps sans (Bebas/Oswald-like)",
  anton: "very heavy condensed sans (Impact-like)",
  "archivo-black": "extra-bold wide grotesk",
  pacifico: "round brush/retro script",
  caveat: "handwritten marker script",
};

const DraftLayer = z.object({
  type: z.enum(["text", "shape", "image", "qr"]),
  role: z.enum(ROLES).describe("What the layer is for. Seller-replaceable text gets a specific role; anything purely visual is 'decoration'."),
  name: z.string().describe("Short human name, e.g. 'Headline', 'Price badge', 'Corner blob'"),
  x: z.number().describe("Left edge, % of canvas width (0-100)"),
  y: z.number().describe("Top edge, % of canvas height (0-100)"),
  w: z.number().describe("Width, % of canvas width"),
  h: z.number().describe("Height, % of canvas height"),
  rotate: z.number().describe("Degrees, usually 0"),
  opacity: z.number().describe("0-1, usually 1"),
  text: z.string().describe("Text layers: the exact visible text, line breaks as \\n. Others: ''"),
  font: z.enum(FONT_IDS as [FontId, ...FontId[]]).describe("Closest bundled font (text layers). Others: 'inter'"),
  weight: z.number().describe("400-800"),
  italic: z.boolean(),
  size: z.number().describe("Font size in px if the canvas were 1080px wide (capital letters are ~0.7 of this)"),
  color: z.string().describe("Text colour #rrggbb"),
  align: z.enum(["left", "center", "right"]),
  uppercase: z.boolean(),
  letterSpacing: z.number().describe("em, e.g. 0, 0.05, 0.2"),
  lineHeight: z.number().describe("e.g. 0.95 for tight headlines, 1.2 for body"),
  maxLines: z.number().describe("Number of lines the text occupies"),
  strike: z.boolean().describe("Struck-through (old prices)"),
  textBg: z.string().describe("If the text sits on its own pill/box (button, tag): that box colour #rrggbb, else ''"),
  shape: z.enum(SHAPES).describe("Shape layers: rect, ellipse, ring (outline circle), triangle, burst (starburst badge), star, blob (organic), line, wave. Others: 'rect'"),
  fill: z.string().describe("Shape fill #rrggbb, else ''"),
  stroke: z.string().describe("Outline colour #rrggbb or ''"),
  strokeWidth: z.number().describe("px on a 1080 canvas, 0 if none"),
  radius: z.number().describe("Corner radius px on a 1080 canvas (shapes, text boxes, rounded photos)"),
  mask: z.enum(["none", "rounded", "circle", "arch", "pill"]).describe("Image layers: photo frame shape"),
  photoIndex: z.number().describe("Image layers: 0 for the main product photo, 1 for a second photo, etc."),
});
const Draft = z.object({
  name: z.string().describe("A short template name describing the look, e.g. 'Bold sale burst', 'Soft arch product'"),
  category: z.enum(CATEGORIES),
  palette: z.array(z.object({ name: z.string().describe("background, primary, accent, ink, light…"), hex: z.string() })).describe("3-6 main colours"),
  background: z.object({ kind: z.enum(["solid", "linear", "radial", "photo"]), color: z.string(), color2: z.string().describe("Second gradient colour or ''"), angle: z.number() }),
  layers: z.array(DraftLayer).describe("Bottom to top, excluding the background"),
});
type DraftT = z.infer<typeof Draft>;

const SYSTEM = `You convert a flat social-media poster or product flyer image into an editable, layered template for a poster renderer.
Rebuild the design faithfully as layers, bottom to top:
- Every separate block of text is its own text layer. Give it a role: business_name (shop/brand name), product_name (main product or headline), price, old_price (struck-through or "was"), offer (discount, "sale", "new arrival", badge words), cta ("order now", "DM to buy"), link (web address, handle or phone), tagline (supporting line, details, delivery info), or decoration (any other words).
- The box (x, y, w, h in % of the canvas) should hug the text block tightly. size = font size in px as if the canvas were 1080px wide.
- Anything that shows the product (a photo, a cut-out, a model wearing it, or even a simple drawing of a shoe, bag, bottle or plate of food) becomes ONE image layer with role product_photo covering the product's area (photoIndex 0, then 1, 2 for more products). Never rebuild a product out of shapes: sellers will drop their own photo into that slot.
- If the product sits in a frame (arch, circle, rounded card, pill), make the image layer the size of the frame and set its mask (arch, circle, rounded, pill) instead of adding a shape for the frame. Logos become image layers with role logo.
- Decorative graphics (blobs, circles behind the product, bursts, bands, lines) become simple shapes (rect, ellipse, ring, triangle, burst, star, blob, line, wave) with their colours.
- Each role other than decoration is used by at most one text layer. A headline split over two lines in different styles is still ONE product_name layer covering both lines.
- A button or tag behind text: put it on the text layer as textBg + radius, not as a separate shape.
- Choose the closest bundled font for each text layer:
${FONT_IDS.map((f) => `  ${f}: ${FONT_GUIDE[f]}`).join("\n")}
- Colours are #rrggbb. Also list the 3-6 main colours as the palette.
Be precise about positions and sizes: this template will be filled with other sellers' products, so layout fidelity matters most.`;

/** Asks the vision model for a layered draft. Returns null if AI is off or the call fails. */
export async function draftFromImage(image: string, size: SizeKey): Promise<{ doc: PosterDoc; name: string; category: Category } | null> {
  const out = await askJSON(Draft, SYSTEM, { text: `Canvas: ${size} (${size === "square" ? "1:1" : size === "portrait" ? "4:5" : "9:16"}). Convert this design into layers.`, images: [image] }, { effort: "high", maxTokens: 12000, name: "poster_template" });
  if (!out || !out.layers.length) return null;
  return { doc: draftToDoc(out, size), name: out.name.slice(0, 60) || "Untitled design", category: out.category };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "c";

export function draftToDoc(d: DraftT, size: SizeKey): PosterDoc {
  // Palette swatches with stable ids; layer colours close to a swatch become references to it.
  const palette: { id: string; name: string; hex: string }[] = [];
  for (const p of d.palette) {
    const hex = p.hex.toLowerCase();
    if (!HEX.test(hex) || palette.some((s) => colorDistance(s.hex, hex) < 6)) continue;
    let id = slug(p.name); while (palette.some((s) => s.id === id)) id += "2";
    palette.push({ id, name: p.name.slice(0, 24) || id, hex });
  }
  const ref = (hex: string, fallback: string) => {
    const h = (hex || "").toLowerCase();
    if (!HEX.test(h)) return fallback;
    const near = palette.map((s) => ({ s, d: colorDistance(s.hex, h) })).sort((a, b) => a.d - b.d)[0];
    return near && near.d < 22 ? `$${near.s.id}` : h;
  };
  const bg = d.background;
  const fill = bg.kind === "photo" ? { kind: "photo", index: 0, overlay: "#000000", overlayOpacity: 0.25 }
    : bg.kind === "solid" || !HEX.test(bg.color2) ? { kind: "solid", color: ref(bg.color, "#ffffff") }
    : bg.kind === "radial" ? { kind: "radial", from: ref(bg.color, "#ffffff"), to: ref(bg.color2, "#eeeeee") }
    : { kind: "linear", from: ref(bg.color, "#ffffff"), to: ref(bg.color2, "#eeeeee"), angle: bg.angle || 180 };
  const layers: unknown[] = [{ type: "background", id: "bg", name: "Background", fill }];
  let n = 0;
  for (const l of d.layers) {
    const id = `${l.type === "text" ? l.role.replace("_name", "").replace("_", "") : l.type}${++n}`;
    const base = { id, name: l.name, role: l.role, x: l.x, y: l.y, w: l.w, h: l.h, rotate: l.rotate, opacity: l.opacity || 1 };
    if (l.type === "text") {
      layers.push({
        ...base, type: "text", text: l.text, font: l.font, weight: l.weight, italic: l.italic, size: l.size, color: ref(l.color, "#111111"), align: l.align, vAlign: "middle",
        uppercase: l.uppercase, letterSpacing: l.letterSpacing, lineHeight: l.lineHeight || 1.1, maxLines: Math.max(1, Math.round(l.maxLines || 1)) + (l.role === "product_name" || l.role === "tagline" ? 1 : 0),
        strike: l.strike || l.role === "old_price", autoFit: true, bg: HEX.test(l.textBg) ? ref(l.textBg, "") : "", radius: l.radius, pad: HEX.test(l.textBg) ? Math.min(28, l.size * 0.3) : 0,
      });
    } else if (l.type === "shape") {
      layers.push({ ...base, type: "shape", shape: l.shape, fill: ref(l.fill, "transparent"), fill2: "", stroke: ref(l.stroke, "transparent"), strokeWidth: l.strokeWidth, radius: l.radius });
    } else if (l.type === "image") {
      layers.push({ ...base, type: "image", slot: l.role === "logo" ? "logo" : "product_photo", index: Math.max(0, Math.round(l.photoIndex)), fit: "cover", mask: l.mask, radius: l.radius || 24, border: "", borderWidth: 0, shadow: false });
    } else {
      layers.push({ ...base, type: "qr", color: ref(l.color, "#111111"), bg: "#ffffff" });
    }
  }
  return normalizeDoc({ v: 1, size, palette, layers: dedupeRoles(layers as Record<string, unknown>[]) });
}

/**
 * One text layer per seller role. Stacked duplicates (a headline split over two lines) merge into one
 * box; anything else becomes a tagline (if free) or plain decoration so fill never repeats a value.
 */
function dedupeRoles(layers: Record<string, unknown>[]) {
  const out: Record<string, unknown>[] = [];
  const seen = new Map<string, Record<string, unknown>>();
  for (const l of layers) {
    const role = l.role as string;
    if (l.type !== "text" || role === "decoration") { out.push(l); continue; }
    const first = seen.get(role);
    if (!first) { seen.set(role, l); out.push(l); continue; }
    const [fy, fh, ly, lh] = [first.y, first.h, l.y, l.h].map(Number);
    const stacked = ly >= fy && ly - (fy + fh) < 6 && Math.abs(Number(first.x) - Number(l.x)) < 15;
    if (stacked) {
      const x = Math.min(Number(first.x), Number(l.x));
      first.w = Math.max(Number(first.x) + Number(first.w), Number(l.x) + Number(l.w)) - x;
      first.x = x; first.h = ly + lh - fy;
      first.text = `${first.text}\n${l.text}`;
      first.maxLines = Number(first.maxLines) + Number(l.maxLines);
    } else if (!seen.has("tagline")) { l.role = "tagline"; seen.set("tagline", l); out.push(l); }
    else { l.role = "decoration"; out.push(l); }
  }
  return out;
}

/* ── Reference mode: same composition, deliberately different type, colour and graphics. ── */
const FONT_SWAP: Record<FontId, FontId> = {
  inter: "space-grotesk", "space-grotesk": "inter", poppins: "montserrat", montserrat: "poppins",
  "playfair-display": "fraunces", fraunces: "dm-serif-display", "dm-serif-display": "playfair-display",
  "bebas-neue": "anton", anton: "bebas-neue", "archivo-black": "poppins", pacifico: "caveat", caveat: "pacifico",
};
const SAMPLE: Record<string, string> = {
  business_name: "Your Brand", product_name: "Product name here", price: "₦25,000", old_price: "₦32,000", offer: "20% OFF",
  cta: "Order now", link: "knotfy.com/yourshop", tagline: "Fast delivery · Pay on delivery",
};

function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return Math.abs(h); }

/**
 * Turns a faithful draft into an original Knotfy design: the layout stays (that is the useful,
 * non-protectable part) while typography, colours, graphics and sample copy all change.
 * Deterministic for a given seed, and every change is listed for the founder.
 */
export function originalize(doc: PosterDoc, seed: string): { doc: PosterDoc; notes: string[] } {
  const d: PosterDoc = JSON.parse(JSON.stringify(doc));
  const h = hash(seed);
  const shift = (h % 2 ? 1 : -1) * (40 + (h % 6) * 10); // ±40–90°
  const notes: string[] = [];
  const recolor = (hex: string) => {
    const [hh, s, l] = hexToHsl(hex);
    if (s < 0.14) return hslToHex(hh + 25, Math.min(0.12, s + 0.04), Math.min(0.97, Math.max(0.03, l + (l > 0.5 ? -0.02 : 0.03)))); // neutrals: slight new tint
    return hslToHex(hh + shift, Math.min(0.95, s * 0.92 + 0.04), Math.min(0.92, Math.max(0.08, l + (l > 0.5 ? -0.04 : 0.04))));
  };
  for (const s of d.palette) s.hex = recolor(s.hex);
  if (d.palette.length) notes.push(`Colours: palette hue shifted ${shift > 0 ? "+" : ""}${shift}° with new tints on neutrals`);
  const rc = (c: string) => (HEX.test(c) ? recolor(c) : c);

  const fonts = new Set<string>();
  for (const l of d.layers as Layer[]) {
    if (l.type === "background") {
      const f = l.fill;
      if (f.kind === "solid") f.color = rc(f.color);
      else if (f.kind === "linear") { f.from = rc(f.from); f.to = rc(f.to); f.angle = (f.angle + 45) % 360; }
      else if (f.kind === "radial") { f.from = rc(f.from); f.to = rc(f.to); }
    } else if (l.type === "text") {
      const from: FontId = isGoogleFont(l.font) ? "inter" : l.font; // matched Google Fonts are someone else's choice: swap too
      const to = FONT_SWAP[from];
      fonts.add(`${fontLabel(l.font)} → ${FONTS[to].label}`);
      l.font = to; l.weight = snapWeight(to, l.weight); l.italic = l.italic && (FONTS[to].italic as readonly number[]).length > 0;
      l.color = rc(l.color); if (l.bg) l.bg = rc(l.bg);
      if (l.bg) l.radius = l.radius > 40 ? 10 : 999;
      l.letterSpacing = l.uppercase ? Math.max(0.02, l.letterSpacing * 0.5 + 0.03) : l.letterSpacing;
      if (SAMPLE[l.role]) l.text = SAMPLE[l.role];
    } else if (l.type === "shape") {
      l.fill = rc(l.fill); l.stroke = rc(l.stroke); if (l.fill2) l.fill2 = rc(l.fill2);
      const was = l.shape;
      if (l.shape === "burst") l.shape = "star";
      else if (l.shape === "star") l.shape = "burst";
      else if (l.shape === "ellipse") l.shape = "blob";
      else if (l.shape === "blob") l.shape = "ellipse";
      else if (l.shape === "rect") l.radius = l.radius > 0 ? 0 : Math.round(Math.min(48, (l.h / 100) * 1080 * 0.2));
      notes.push(was === l.shape ? `Shape "${l.name}": corners changed` : `Shape "${l.name}": ${was} → ${l.shape}`);
    } else if (l.type === "image") {
      const was = l.mask;
      l.mask = was === "rounded" ? "arch" : was === "arch" ? "rounded" : was === "none" ? "rounded" : was === "pill" ? "rounded" : was;
      if (l.mask === "rounded") l.radius = 36;
      if (l.border) l.border = rc(l.border);
      if (was !== l.mask) notes.push(`Photo frame "${l.name}": ${was} → ${l.mask}`);
    } else if (l.type === "qr") { l.color = rc(l.color); }
  }
  if (fonts.size) notes.unshift(`Typography: ${[...fonts].join(", ")}`);
  notes.push("Sample copy replaced with Knotfy placeholders; layout kept");
  return { doc: normalizeDoc(d), notes };
}

/** A clean starting layout when AI is off or can't read an image. */
export function blankDoc(size: SizeKey): PosterDoc {
  const tall = size !== "square";
  return normalizeDoc({
    v: 1, size,
    palette: [{ id: "bg", name: "Background", hex: "#f3efe8" }, { id: "ink", name: "Ink", hex: "#171512" }, { id: "accent", name: "Accent", hex: "#0a9f5c" }],
    layers: [
      { type: "background", id: "bg", name: "Background", fill: { kind: "solid", color: "$bg" } },
      { type: "text", id: newId("biz"), name: "Business name", role: "business_name", text: "Your Brand", font: "poppins", weight: 600, size: 40, x: 8, y: 5, w: 84, h: 7, align: "center", color: "$ink", maxLines: 1 },
      { type: "image", id: newId("photo"), name: "Product photo", role: "product_photo", x: 10, y: tall ? 14 : 15, w: 80, h: tall ? 52 : 50, mask: "rounded", radius: 36 },
      { type: "text", id: newId("prod"), name: "Product name", role: "product_name", text: "Product name here", font: "playfair-display", weight: 700, size: 76, x: 8, y: tall ? 68 : 67, w: 84, h: tall ? 10 : 12, align: "center", color: "$ink", maxLines: 2, lineHeight: 1 },
      { type: "text", id: newId("price"), name: "Price", role: "price", text: "₦25,000", font: "poppins", weight: 800, size: 60, x: 8, y: tall ? 80 : 81, w: 46, h: 8, color: "$accent", maxLines: 1 },
      { type: "text", id: newId("cta"), name: "Button", role: "cta", text: "Order now", font: "inter", weight: 600, size: 32, x: 56, y: tall ? 80.5 : 81.5, w: 36, h: 7, align: "center", color: "#ffffff", bg: "$ink", radius: 999, pad: 10, maxLines: 1 },
      { type: "text", id: newId("link"), name: "Link", role: "link", text: "knotfy.com/yourshop", font: "inter", weight: 400, size: 26, x: 8, y: tall ? 91 : 91, w: 84, h: 5, align: "center", color: "$ink", maxLines: 1 },
    ],
  });
}
