import "server-only";
import * as z from "zod/v4";
import { askJSON, VOICE } from "../ai";
import { describeDoc, findLayer, type Op } from "./patch";
import type { PosterDoc } from "./schema";

/**
 * The seller-side poster agent. It only ever returns words (copy for role layers) and small JSON
 * patches. Pixels always come from the renderer, so a design never drifts or degrades.
 */

/** `others`: the template's remaining words (decoration text layers), which also get rewritten for the seller. */
export type TemplateBrief = { id: string; name: string; category: string; size: string; roles: string[]; others?: { id: string; text: string }[]; limits?: Record<string, number>; headline?: string };
export type Copy = { product_name: string; offer: string; cta: string; tagline: string };
export type Picked = { picks: { templateId: string; why: string; copy: Copy; extra?: Record<string, string> }[]; caption: string };

const LANG = {
  english: "Clear, punchy Nigerian English.",
  pidgin: "Nigerian Pidgin English, natural and playful, the way Lagos sellers post. Keep it readable.",
} as const;
export type Lang = keyof typeof LANG;

const PickSchema = z.object({
  picks: z.array(z.object({
    templateId: z.string(),
    why: z.string().describe("Under 12 words: why this design suits the post"),
    product_name: z.string().describe("The product or headline, max 5 words"),
    offer: z.string().describe("Badge text, max 3 words, e.g. 'NEW IN', '20% OFF', 'Fresh stock'. Only claim a discount if the seller gave one"),
    cta: z.string().describe("Button text, max 3 words, e.g. 'Order now', 'Chat to buy'"),
    tagline: z.string().describe("One short supporting line, max 8 words, from the seller's details (delivery, quality, size)"),
    other: z.array(z.object({ id: z.string(), text: z.string() })).describe("New words for each of this template's 'other words', same id, about the same length as the original so it fits the same space"),
  })).describe("Exactly 3 different templates, best first"),
  caption: z.string().describe("Instagram/WhatsApp caption: hook first line, 2-5 short lines, price if given, ends with the exact link on its own line"),
});

export async function pickTemplates(i: { brief: string; price: string; oldPrice: string; lang: Lang; business: string; link: string; templates: TemplateBrief[]; hasPhoto: boolean }): Promise<Picked | null> {
  const sys = `${VOICE}
You are the poster designer for a seller. From the live templates listed, choose the 3 that best fit what they are selling and the mood of their post (category first, then whether the template has the roles their details need: a price, an old price for discounts, a photo).
Then write the short words that go into each template's text slots. Words must be short: they sit on a poster. No emojis on the poster text.
Some templates have a "drawn headline": custom lettering whose letter shapes are part of the design. Its new words must keep the same shape: the same number of words in the same order, each new word within ±2 letters of the word it replaces, same case (e.g. "KNOW YOUR WORTH" → "GROW YOUR SALES", never "WhatsApp Sales ONE LINK"). Put each word in the slot of the word it replaces.
Some templates also have "other words" (feature cards, stats, small labels). Rewrite every one of them for this seller and product, keeping each about as long as the original (it must fit the same space) and keeping numbers as numbers only when the seller gave them; otherwise use short benefit words.
Language: ${LANG[i.lang]}
Never invent prices, discounts, stock levels or delivery promises that the seller didn't give.`;
  const text = `Seller: ${i.business}
What they want to post: ${i.brief || "(not described)"}
Price: ${i.price || "not given"}${i.oldPrice ? `\nOld price (it's a discount): ${i.oldPrice}` : ""}
Has product photos: ${i.hasPhoto ? "yes" : "no"}
Tracked link for the caption: ${i.link}

Live templates (id · name · category · size · text/photo slots):
${i.templates.map((t) => `${t.id} · ${t.name} · ${t.category} · ${t.size} · ${t.roles.join(", ")}${t.headline ? `\n  drawn headline (keep the shape): ${t.headline}` : ""}${t.limits ? `\n  slot limits (characters, the words must fit the original spots): ${Object.entries(t.limits).map(([r, n]) => `${r} ≤ ${n}`).join(", ")}` : ""}${t.others?.length ? `\n  other words: ${t.others.map((o) => `${o.id}="${o.text.replace(/\s+/g, " ")}" (max ${Math.max(4, Math.ceil(o.text.length * 1.15))} chars)`).join(" · ")}` : ""}`).join("\n")}`;
  const out = await askJSON(PickSchema, sys, text, { effort: "low", maxTokens: 4000, name: "poster_picks" });
  if (!out) return null;
  const ids = new Set(i.templates.map((t) => t.id));
  const seen = new Set<string>();
  const picks = out.picks.filter((p) => ids.has(p.templateId) && !seen.has(p.templateId) && seen.add(p.templateId)).slice(0, 3)
    .map((p) => ({ templateId: p.templateId, why: p.why, copy: { product_name: p.product_name, offer: p.offer, cta: p.cta, tagline: p.tagline }, extra: Object.fromEntries(p.other.filter((o) => o.text.trim()).map((o) => [o.id, o.text.trim().slice(0, 120)])) }));
  // Top up from the rest if the model returned fewer than 3 valid ids.
  for (const t of i.templates) { if (picks.length >= 3) break; if (!seen.has(t.id)) { seen.add(t.id); picks.push({ templateId: t.id, why: "Another look", copy: picks[0]?.copy ?? copyByRules(i), extra: {} }); } }
  if (!picks.length) return null;
  return { picks, caption: out.caption.includes(i.link) ? out.caption : `${out.caption.trim()}\n\n👉 ${i.link}` };
}

export function copyByRules(i: { brief: string; oldPrice: string; lang: Lang }): Copy {
  const words = i.brief.replace(/[^\p{L}\p{N}\s'-]/gu, " ").split(/\s+/).filter(Boolean);
  const pidgin = i.lang === "pidgin";
  return {
    product_name: words.slice(0, 4).join(" ") || "New arrival",
    offer: i.oldPrice ? "SALE" : pidgin ? "E DON LAND" : "NEW IN",
    cta: pidgin ? "Order now o" : "Order now",
    tagline: pidgin ? "Quality wey go last" : "Fast delivery, quality you can trust",
  };
}

export function pickByRules(i: { brief: string; price: string; oldPrice: string; lang: Lang; link: string; business: string; templates: TemplateBrief[] }): Picked {
  const b = i.brief.toLowerCase();
  const score = (t: TemplateBrief) => (b.includes(t.category) ? 3 : 0) + (i.oldPrice && t.roles.includes("old_price") ? 2 : 0) + (t.roles.includes("price") ? 1 : 0);
  const sorted = [...i.templates].sort((a, z2) => score(z2) - score(a)).slice(0, 3);
  const copy = copyByRules(i);
  return {
    picks: sorted.map((t) => ({ templateId: t.id, why: t.name, copy })),
    caption: `${copy.product_name}${i.price ? ` for ${i.price}` : ""} ✨\n${i.business}\n\nTap to order on WhatsApp 👇\n${i.link}`,
  };
}

/* ── Plain-words edits → JSON patch ── */
const EditSchema = z.object({
  ops: z.array(z.object({
    op: z.enum(["set", "remove", "add", "move", "palette"]),
    layer: z.string().describe("Layer id (for add: a new id). For palette: ''"),
    field: z.string().describe("set: field name · palette: swatch id · add: layer type · move/remove: ''"),
    value: z.string().describe("New value as text. Numbers as digits, colours #rrggbb, booleans true/false. add: JSON object of the new layer's fields"),
  })),
  repaints: z.array(z.object({
    kind: z.enum(["pixels", "lettering"]),
    x: z.number(), y: z.number(), w: z.number(), h: z.number(),
    instruction: z.string().describe("pixels: the exact visual change, e.g. 'make the sweater royal blue'. lettering: ''"),
    layers: z.array(z.string()).describe("lettering: ids of the lettering text layers being restyled. pixels: []"),
    newText: z.string().describe("lettering: the exact words the lettering must read (from those layers' current text). pixels: ''"),
  })).describe("Only for changes the layers can't express. Usually empty."),
  reply: z.string().describe("One short friendly sentence to the seller saying what you changed (or why you couldn't)"),
});
export type RepaintRequest = z.infer<typeof EditSchema>["repaints"][number];

const EDIT_SYSTEM = `You edit a poster template by returning a small JSON patch. You never redraw anything: you change layer fields.
The poster is a list of layers (bottom to top). Boxes x, y, w, h are % of the canvas (x, y = top-left corner). Pixel values (size, radius, strokeWidth, pad) are for a 1080px-wide canvas. Colours are #rrggbb, or "$id" to use a palette swatch.
Ops:
- set: change one field of one layer. Text fields: text, font, size, weight, color, bg (button/tag colour, '' for none), align (left|center|right), uppercase, italic, maxLines, letterSpacing, lineHeight. Any layer: x, y, w, h, rotate, opacity, hidden. Shapes: fill, stroke, strokeWidth, radius, shape (rect|ellipse|ring|triangle|burst|star|blob|line|wave). Images: photo (the seller's photo number: "1", "2"…), mask (none|rounded|circle|arch|pill), fit (cover|contain), radius. Background layer: color (solid), from + to (gradient), photo (use a seller photo as the full background, "1", "2"…).
- remove: delete a layer (not the background).
- move: change stacking, value front|back|up|down.
- palette: recolour a swatch everywhere it's used (field = swatch id, value = #rrggbb). Prefer this when the seller wants the whole theme recoloured.
- add: a new layer. field = text|shape|image, value = JSON with the fields (x, y, w, h, role, name, and type fields: for image {"slot":"product_photo","photo":"2","mask":"rounded"}; for text {"text","font","size","color","align","maxLines"}).
Rules:
- Do exactly what was asked with the fewest ops. Leave every other layer and field as it is.
- Keep text readable: if you change a background or button colour, also fix any text colour on it that would lose contrast.
- When moving something, keep it inside the canvas and avoid covering the product photo or other text; nudge neighbours only if needed.
- "Remove the badge" means the badge shape and the text on it.
- Fonts available: inter, space-grotesk, poppins, montserrat, playfair-display, dm-serif-display, fraunces, bebas-neue, anton, archivo-black, pacifico, caveat.
- If the request is impossible (e.g. asks for a photo number they don't have), return no ops and say why.
- If the background fill is {"kind":"source"}, the poster is original artwork kept pixel-for-pixel. Text layers, the logo and "Photo area" layers (set hidden false and photo "1" to use a seller photo) are editable with ops. Never remove or move layers named "Cover · …": they hide the original words.
Repaints (an image model repaints one boxed area; expensive, so only when ops cannot do it):
- pixels: changing something that is part of a picture (the artwork, a photo, an illustration): recolour clothing or furniture, remove an object, add a drawn element like a sun or sparkles, change the scenery behind something. Box = the whole object to change (all of it, e.g. the entire sweater including sleeves and the part behind an arm), plus a margin of at least 10% of the object's size on every side, in % of the canvas. Never use it for text, prices, colours of text/shapes/background fills, moving layers or swapping photos: those are ops.
  You cannot see photos or artwork. Never name or guess what a photo shows (no "the sneaker", "the dress"): write the instruction about the change only, referring to "the product in the photo" or "the main object", e.g. "make the product in the photo bright red". In the reply, say "the product" too.
- lettering: text layers marked "lettering": true are drawn display lettering (custom letter shapes, crowns, rings) that fonts can't reproduce. When the seller asks to match the original lettering style, or changes the words of a lettering layer and wants it to look like the original, add one lettering repaint per visually connected group of lettering layers (lines stacked or side by side in one headline), covering only those layers' boxes (union, small margin). List their ids in layers and give the exact words in newText, lines separated by \n in top-to-bottom order. Never include layers that are not marked "lettering".
- One repaint per distinct area, at most 2 per request. Say in the reply what was repainted.`;

export async function editByAi(i: { doc: PosterDoc; request: string; photos: number }): Promise<{ ops: Op[]; reply: string } | null> {
  const text = `Seller has ${i.photos} photo${i.photos === 1 ? "" : "s"} (numbered 1-${Math.max(1, i.photos)}).
Poster:
${JSON.stringify(describeDoc(i.doc))}

Request: ${i.request}`;
  return askJSON(EditSchema, EDIT_SYSTEM, text, { effort: "low", maxTokens: 3000, name: "poster_patch" });
}

/* Rule-based edits for when AI is off or out of credits: the common asks only. */
const COLORS: Record<string, string> = {
  red: "#d62828", blue: "#1d4ed8", green: "#0a9f5c", yellow: "#f5c400", orange: "#f97316", pink: "#ec4899", purple: "#7c3aed",
  black: "#111111", white: "#ffffff", gold: "#c9a227", brown: "#7a4a2a", navy: "#1e2a5a", grey: "#9ca3af", gray: "#9ca3af", cream: "#f5efe2", teal: "#0d9488", wine: "#6d1a36", maroon: "#6d1a36",
};
const ORD: Record<string, number> = { first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, fifth: 5, "5th": 5, last: -1 };
const ALIAS: Record<string, string> = { badge: "offer", discount: "offer", button: "cta", name: "business_name", brand: "business_name", title: "product_name", headline: "product_name", product: "product_name", photo: "product_photo", picture: "product_photo", image: "product_photo", qr: "link", website: "link", "old price": "old_price" };

export function editByRules(doc: PosterDoc, request: string, photos: number): { ops: Op[]; reply: string } {
  const r = request.toLowerCase();
  const ops: Op[] = [];
  const colorWord = Object.keys(COLORS).find((c) => new RegExp(`\\b${c}\\b`).test(r));
  const bg = doc.layers.find((l) => l.type === "background")!;
  if (/background|bg\b/.test(r) && colorWord) ops.push({ op: "set", layer: bg.id, field: "color", value: COLORS[colorWord] });
  const ph = r.match(/\b(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last|\d)\b[^.]*\b(photo|picture|pic|image)/);
  if (ph && /\b(use|switch|change|swap|put)\b/.test(r)) {
    const n = ORD[ph[1]] ?? Number(ph[1]);
    const num = n === -1 ? photos : n;
    const img = doc.layers.find((l) => l.type === "image" && l.slot === "product_photo");
    if (img && num >= 1 && num <= photos) ops.push({ op: "set", layer: img.id, field: "photo", value: String(num) });
    else return { ops: [], reply: `You have ${photos} photo${photos === 1 ? "" : "s"}. Add more on your profile page first.` };
  }
  const target = (word: string) => { const key = ALIAS[word] ?? word.replace(/\s+/g, "_"); return findLayer(doc, key); };
  const mv = r.match(/move (?:the |my )?([a-z ]+?) to (?:the )?(top|bottom|left|right|middle|centre|center)/);
  if (mv) {
    const l = target(mv[1].trim());
    if (l && l.type !== "background") {
      const pos = mv[2];
      if (pos === "top") ops.push({ op: "set", layer: l.id, field: "y", value: "4" });
      if (pos === "bottom") ops.push({ op: "set", layer: l.id, field: "y", value: String(Math.max(0, 96 - l.h)) });
      if (pos === "left") ops.push({ op: "set", layer: l.id, field: "x", value: "5" });
      if (pos === "right") ops.push({ op: "set", layer: l.id, field: "x", value: String(Math.max(0, 95 - l.w)) });
      if (pos === "middle" || pos === "centre" || pos === "center") ops.push({ op: "set", layer: l.id, field: "x", value: String((100 - l.w) / 2) });
    }
  }
  const rm = r.match(/(?:remove|delete|hide|take away|comot) (?:the |my )?([a-z ]+?)(?:$|[.,!]| from| please)/);
  if (rm) {
    const word = rm[1].trim();
    const l = target(word);
    if (l && l.type !== "background") {
      ops.push({ op: "remove", layer: l.id, field: "", value: "" });
      if (l.role === "offer") for (const s of doc.layers) if (s.type === "shape" && s !== l && Math.abs(s.x + s.w / 2 - (l.x + l.w / 2)) < 8 && Math.abs(s.y + s.h / 2 - (l.y + l.h / 2)) < 8) ops.push({ op: "remove", layer: s.id, field: "", value: "" });
    }
  }
  const tc = r.match(/make (?:the |my )?([a-z ]+?) (?:text )?(?:colou?r )?(red|blue|green|yellow|orange|pink|purple|black|white|gold|brown|navy|grey|gray|cream|teal|wine|maroon)/);
  if (tc && !/background/.test(tc[1])) { const l = target(tc[1].trim()); if (l?.type === "text") ops.push({ op: "set", layer: l.id, field: "color", value: COLORS[tc[2]] }); else if (l?.type === "shape") ops.push({ op: "set", layer: l.id, field: "fill", value: COLORS[tc[2]] }); }
  if (/\b(bigger|larger)\b/.test(r)) { const m = r.match(/(?:make )?(?:the )?([a-z ]+?) (?:bigger|larger)/); const l = m && target(m[1].trim()); if (l?.type === "text") ops.push({ op: "set", layer: l.id, field: "size", value: String(Math.round(l.size * 1.25)) }); }
  if (/\bsmaller\b/.test(r)) { const m = r.match(/(?:make )?(?:the )?([a-z ]+?) smaller/); const l = m && target(m[1].trim()); if (l?.type === "text") ops.push({ op: "set", layer: l.id, field: "size", value: String(Math.round(l.size * 0.8)) }); }
  return { ops, reply: ops.length ? "Done." : "I couldn't work that one out without AI. Try: “make the background red”, “move the price to the top”, “use my second photo” or “remove the badge”." };
}
