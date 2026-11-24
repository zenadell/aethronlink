import "server-only";
import * as z from "zod/v4";
import { db } from "../db";
import { askJSON } from "../ai";
import { ACCENTS, isAccent, isPattern, isType, PATTERNS, PHOTO_LAYOUTS, renderPost, TYPES, type Accent, type Brand, type Pattern, type SignatureCopy, type SignatureLayout, type TypeStyle } from "../marketing/image";

/**
 * Signature designs: Knotfy's own elegant design system, made for a seller with their name, logo,
 * product photos, price and link. Drawn by our renderer (no image AI), so it's instant, pixel-exact
 * and costs only the words (one small text-AI call). Layout × colour × type style × pattern gives
 * hundreds of looks. 1 poster credit; each change asked for afterwards is 1 more.
 */

export const SIGNATURES = [
  { id: "sig-product", layout: "product", name: "Product card" },
  { id: "sig-magazine", layout: "magazine", name: "Magazine cover" },
  { id: "sig-arch", layout: "arch", name: "Arch" },
  { id: "sig-badge", layout: "badge", name: "Price badge" },
  { id: "sig-duo", layout: "duo", name: "Two photos" },
  { id: "sig-statement", layout: "statement", name: "Bold words" },
  { id: "sig-minimal", layout: "minimal", name: "Minimal" },
  { id: "sig-stat", layout: "stat", name: "Big offer" },
  { id: "sig-steps", layout: "steps", name: "How to order" },
  { id: "sig-menu", layout: "menu", name: "Price list / menu" },
  { id: "sig-event", layout: "event", name: "Event" },
] as const satisfies readonly { id: string; layout: SignatureLayout; name: string }[];
export const signatureById = (id: string) => SIGNATURES.find((s) => s.id === id) ?? null;
const SELLER_LAYOUTS = SIGNATURES.map((s) => s.layout) as [SignatureLayout, ...SignatureLayout[]];

type Saved = { kind: "signature"; layout: SignatureLayout; copy: SignatureCopy; accent: Accent; type: TypeStyle; pattern: Pattern; photoIds: string[]; linkId: string; link: string };

const LAYOUT_GUIDE = `Layouts: product (photo in a big card + price tag), magazine (full-width photo fading into colour; fashion, beauty, lifestyle), arch (photo in an elegant arch; luxury, beauty, hair, fashion), badge (round photo + big price/offer badge; sales), duo (two photos; collections), statement (big words + price), minimal (centred, quiet, premium), stat (one huge TRUE offer), steps (3 steps to order), menu (price list: up to 6 'Item | ₦price' lines; food, services, multiple products), event (date badge + title + details; events, launches, pop-ups).`;
const STYLE_GUIDE = `Colours (accent): solid emerald, gold (luxury, jewellery, hair), rose (beauty, valentine), royal (gadgets), sunset (food), violet; gradients ocean (blue: gadgets, tech, laundry, clean), jade (green: fresh, health, plants), sunrise (purple→orange: beauty, fashion, events), aurora (teal: wellness, home), plum (purple + gold: luxury, nightlife).
Type styles: modern (clean sans), elegant (fashion serif: luxury, beauty, fashion), bold (tall condensed capitals: sales, sneakers, gadgets, urgency), classic (soft display serif: food, home, events), playful (script accent: cakes, kids, gifts, fun).
Patterns (subtle background): none, dots, grid (tech, services), diagonal (sales, energy), rings (premium, events).`;

const Copy = z.object({
  kicker: z.string().describe("2-3 words above the headline, e.g. 'NEW ARRIVAL', 'This week only' (for the event layout: e.g. 'You're invited')"),
  headline: z.string().describe("The big words, max 7 words, punchy, no emojis"),
  sub: z.string().describe("One supporting line, max 16 words, using only facts the seller gave"),
  cta: z.string().describe("Button, max 3 words, e.g. 'Order now', 'Chat to buy', 'DM to order', 'Book a seat'"),
  points: z.array(z.string()).describe("steps: 3 short steps to order. menu: up to 6 'Item | price' lines ONLY with prices the seller gave (else just items). event: up to 3 details (venue, time...). Else []"),
  stat: z.string().describe("stat/badge: a short TRUE offer like '25% OFF' (only if the old price makes it true), 'NEW', '2 FOR 1' (only if said). event: the date if given. Else ''"),
  accent: z.enum(Object.keys(ACCENTS) as [Accent, ...Accent[]]),
  type: z.enum(Object.keys(TYPES) as [TypeStyle, ...TypeStyle[]]),
  pattern: z.enum(PATTERNS),
});
const Edit = Copy.extend({
  layout: z.enum(SELLER_LAYOUTS).describe("Keep the current layout unless they asked for a different look"),
  reply: z.string().describe("One short friendly line saying what you changed"),
});
const Set3 = z.object({
  options: z.array(Copy.extend({ layout: z.enum(SELLER_LAYOUTS) })).describe("Exactly 3 posters that look clearly different: different layouts, colours and type styles"),
  caption: z.string().describe("A ready-to-post caption for WhatsApp Status / Instagram: 2-4 short lines, 0-3 emojis, ends with the link"),
});

const RULES = (lang: string) => `You are a senior graphic designer making a promo poster for a small Nigerian business. Short, confident, premium words. ${lang === "pidgin" ? "Write in light, natural Nigerian Pidgin." : "Plain English."}
Never invent prices, discounts, stock levels, delivery promises, dates or facts the seller didn't give. No emojis on the poster.
${LAYOUT_GUIDE}
${STYLE_GUIDE}
Choose colour, type style and pattern that suit the product and mood; premium and tasteful beats loud.`;

/** The seller's brand for the design: business name, logo and the tracked link it should show. */
export async function sellerBrand(userId: string, linkId: string | undefined, url: string): Promise<{ brand: Brand; linkId: string } | null> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { name: true, businessName: true, links: { select: { id: true, title: true }, orderBy: { createdAt: "asc" } } } });
  const l = u?.links.find((x) => x.id === linkId) ?? u?.links[0];
  if (!u || !l) return null;
  const logo = await db.linkPhoto.findFirst({ where: { linkId: l.id, kind: "logo" }, select: { data: true } });
  return { linkId: l.id, brand: { name: (u.businessName || l.title || u.name).slice(0, 32), logo: logo?.data ? `data:image/jpeg;base64,${Buffer.from(logo.data).toString("base64")}` : null, link: url } };
}

async function photosFor(userId: string, ids: string[]) {
  if (!ids.length) return [];
  const rows = await db.linkPhoto.findMany({ where: { id: { in: ids.slice(0, 2) }, link: { userId } }, select: { id: true, data: true } });
  return ids.slice(0, 2).flatMap((id) => { const r = rows.find((x) => x.id === id); return r?.data ? [`data:image/jpeg;base64,${Buffer.from(r.data).toString("base64")}`] : []; });
}

async function store(userId: string, png: Response, saved: Saved, genId?: string) {
  const data = new Uint8Array(await png.arrayBuffer());
  const img = await db.posterAiImage.create({ data: { userId, mime: "image/png", data }, select: { id: true } });
  if (genId) {
    await db.posterAiGeneration.update({ where: { id: genId }, data: { imageId: img.id, record: JSON.stringify(saved) } });
    return { id: genId, image: `/api/poster-ai/${img.id}` };
  }
  const id = `sig_${img.id}`;
  await db.posterAiGeneration.create({ data: { id, userId, templateId: `signature:${saved.layout}`, imageId: img.id, record: JSON.stringify(saved) } });
  return { id, image: `/api/poster-ai/${img.id}` };
}

type Input = { userId: string; linkId?: string; url: string; brief: string; price: string; oldPrice: string; lang: "english" | "pidgin"; photoIds: string[] };
const facts = (p: Input, brand: string) => `Business: ${brand}
What the post is about: ${p.brief}
Price: ${p.price || "not given"}${p.oldPrice ? `\nOld price (it's a discount): ${p.oldPrice}` : ""}
Product photos: ${p.photoIds.length}${p.photoIds.length ? "" : " (do NOT use photo layouts)"}`;
const toCopy = (o: z.infer<typeof Copy>, prices: { price?: string; oldPrice?: string }, layout: SignatureLayout): SignatureCopy => ({
  kicker: o.kicker, headline: o.headline, sub: o.sub, cta: o.cta, points: o.points, price: prices.price, oldPrice: prices.oldPrice,
  stat: layout === "stat" || layout === "badge" || layout === "event" ? o.stat : "",
});
const safeLayout = (l: SignatureLayout, photos: number): SignatureLayout => (PHOTO_LAYOUTS.includes(l) && !photos ? "statement" : l);

async function draw(p: { userId: string; saved: Saved; brand: Brand; genId?: string }) {
  const photos = await photosFor(p.userId, p.saved.photoIds);
  const png = await renderPost({ layout: p.saved.layout, copy: p.saved.copy, brand: p.brand, accent: p.saved.accent, type: p.saved.type, pattern: p.saved.pattern, photos });
  return store(p.userId, png, p.saved, p.genId);
}

/** A new poster in the Signature layout the seller picked. */
export async function makeSignature(p: Input & { signatureId: string }) {
  const sig = signatureById(p.signatureId);
  if (!sig) return { ok: false as const, error: "That design isn't available." };
  const b = await sellerBrand(p.userId, p.linkId, p.url);
  if (!b) return { ok: false as const, error: "Create a link first." };
  const o = await askJSON(Copy, RULES(p.lang), `${facts(p, b.brand.name)}\nLayout (chosen by the seller): ${sig.layout}`, { effort: "low", maxTokens: 1400, name: "signature_copy" });
  if (!o) return { ok: false as const, error: "The AI couldn't write this one. Nothing was charged; try again." };
  const layout = safeLayout(sig.layout, p.photoIds.length);
  const saved: Saved = { kind: "signature", layout, copy: toCopy(o, p, layout), accent: o.accent, type: o.type, pattern: o.pattern, photoIds: p.photoIds.slice(0, 2), linkId: b.linkId, link: p.url };
  return { ok: true as const, ...(await draw({ userId: p.userId, saved, brand: b.brand })) };
}

/** "Design 3 posters": three clearly different Signature posters in one AI call. */
export async function makeSignatureSet(p: Input) {
  const b = await sellerBrand(p.userId, p.linkId, p.url);
  if (!b) return { ok: false as const, error: "Create a link first." };
  const out = await askJSON(Set3, RULES(p.lang), `${facts(p, b.brand.name)}\nLink for the caption: ${p.url}${p.photoIds.length ? "\nMake at least one of the 3 a photo layout." : ""}`, { effort: "low", maxTokens: 3000, name: "signature_set" });
  if (!out?.options.length) return { ok: false as const, error: "The AI couldn't write these. Nothing was charged; try again." };
  const accents = Object.keys(ACCENTS) as Accent[];
  const used = { layout: new Set<string>(), accent: new Set<string>() };
  const items: { id: string; image: string }[] = [];
  for (const o of out.options.slice(0, 3)) {
    // Keep the three clearly different, even if the AI repeated itself.
    let layout = safeLayout(o.layout, p.photoIds.length);
    if (used.layout.has(layout)) layout = (["statement", "minimal", "stat", "steps", ...(p.photoIds.length ? PHOTO_LAYOUTS : [])] as SignatureLayout[]).find((l) => !used.layout.has(l)) ?? layout;
    const accent: Accent = isAccent(o.accent) && !used.accent.has(o.accent) ? o.accent : accents.find((a) => !used.accent.has(a))!;
    used.layout.add(layout); used.accent.add(accent);
    const saved: Saved = { kind: "signature", layout, copy: toCopy(o, p, layout), accent, type: isType(o.type) ? o.type : "modern", pattern: isPattern(o.pattern) ? o.pattern : "none", photoIds: p.photoIds.slice(0, 2), linkId: b.linkId, link: p.url };
    if (layout === "stat" && !saved.copy.stat) saved.copy.stat = p.price || "NEW";
    items.push(await draw({ userId: p.userId, saved, brand: b.brand }));
  }
  return { ok: true as const, items, caption: out.caption.includes(p.url) ? out.caption : `${out.caption.trim()}\n\n👉 ${p.url}` };
}

/** A change, by asking ("make it gold", "more elegant", "use the magazine look", "say free delivery"). */
export async function editSignature(p: { userId: string; id: string; request: string }) {
  const g = await db.posterAiGeneration.findFirst({ where: { id: p.id, userId: p.userId }, select: { record: true } });
  if (!g) return { ok: false as const, error: "That poster wasn't found." };
  const raw = JSON.parse(g.record) as Saved & { photoId?: string | null };
  const s: Saved = { ...raw, type: isType(raw.type) ? raw.type : "modern", pattern: isPattern(raw.pattern) ? raw.pattern : "none", photoIds: raw.photoIds ?? (raw.photoId ? [raw.photoId] : []) };
  const e = await askJSON(Edit, `${RULES("english")}\nYou change an existing poster as the seller asks. Keep everything they didn't ask to change (words, layout, colour, type style, pattern). If they ask for something you can't do, do the closest thing and say so.`,
    `Current poster:\n${JSON.stringify({ layout: s.layout, accent: s.accent, type: s.type, pattern: s.pattern, ...s.copy })}\nProduct photos available: ${s.photoIds.length}\n\nThe seller asks: ${p.request}`, { effort: "low", maxTokens: 1400, name: "signature_edit" });
  if (!e) return { ok: false as const, error: "The AI couldn't make that change. Nothing was charged; try saying it another way." };
  const b = await sellerBrand(p.userId, s.linkId, s.link);
  if (!b) return { ok: false as const, error: "That poster's link is gone." };
  // "Use my second photo": bring the seller's next photo to the front.
  let photoIds = s.photoIds;
  if (/second|other|another|next|2nd|different/i.test(p.request) && /photo|picture|pic|image/i.test(p.request)) {
    const all = await db.linkPhoto.findMany({ where: { linkId: s.linkId, kind: { in: ["photo", "chat"] } }, select: { id: true }, orderBy: { position: "asc" } });
    const ids = all.map((x) => x.id);
    const next = ids.find((id) => !s.photoIds.includes(id)) ?? ids.find((id) => id !== s.photoIds[0]);
    if (next) photoIds = [next, ...s.photoIds.filter((x) => x !== next)].slice(0, 2);
  }
  const layout = safeLayout(e.layout, photoIds.length);
  const saved: Saved = { ...s, layout, copy: toCopy(e, s.copy, layout), accent: isAccent(e.accent) ? e.accent : s.accent, type: isType(e.type) ? e.type : s.type, pattern: isPattern(e.pattern) ? e.pattern : s.pattern, photoIds };
  return { ok: true as const, reply: e.reply, ...(await draw({ userId: p.userId, saved, brand: b.brand, genId: p.id })) };
}

/** A sample of each Signature layout with the seller's own name, logo and photos, for the picker. */
const SAMPLES: Record<string, { copy: SignatureCopy; accent: Accent; type: TypeStyle; pattern: Pattern }> = {
  product: { accent: "emerald", type: "modern", pattern: "none", copy: { kicker: "New arrival", headline: "Fresh stock just landed", sub: "Limited pieces. Chat us on WhatsApp to order yours.", cta: "Order now", points: [], stat: "", price: "₦25,000" } },
  magazine: { accent: "rose", type: "elegant", pattern: "none", copy: { kicker: "The new collection", headline: "Made to be noticed", sub: "Order on WhatsApp, delivered to your door.", cta: "Shop now", points: [], stat: "", price: "₦25,000" } },
  arch: { accent: "gold", type: "elegant", pattern: "rings", copy: { kicker: "Signature piece", headline: "Quiet luxury", sub: "", cta: "Order now", points: [], stat: "", price: "₦25,000" } },
  badge: { accent: "sunrise", type: "bold", pattern: "diagonal", copy: { kicker: "Weekend sale", headline: "Grab yours before it's gone", sub: "", cta: "Shop now", points: [], stat: "20% OFF", price: "₦25,000", oldPrice: "₦32,000" } },
  duo: { accent: "plum", type: "modern", pattern: "none", copy: { kicker: "Pick your colour", headline: "Two looks, one favourite", sub: "", cta: "Chat to buy", points: [], stat: "", price: "₦25,000" } },
  statement: { accent: "ocean", type: "modern", pattern: "grid", copy: { kicker: "This week only", headline: "Your best look starts here", sub: "Quality you can feel, delivered to your door.", cta: "Chat to buy", points: [], stat: "", price: "₦25,000", oldPrice: "₦32,000" } },
  minimal: { accent: "jade", type: "classic", pattern: "dots", copy: { kicker: "Now available", headline: "Simply made, made to last", sub: "Order on WhatsApp in one tap.", cta: "Order now", points: [], stat: "", price: "₦25,000" } },
  stat: { accent: "rose", type: "bold", pattern: "diagonal", copy: { kicker: "Weekend sale", headline: "On everything in store", sub: "While stock lasts. Tap the link to order.", cta: "Shop now", points: [], stat: "20% OFF" } },
  steps: { accent: "royal", type: "modern", pattern: "grid", copy: { kicker: "How to order", headline: "Ordering is easy", sub: "", cta: "Order now", points: ["Pick your favourite", "Send us a DM", "We deliver to you"], stat: "" } },
  menu: { accent: "sunset", type: "classic", pattern: "none", copy: { kicker: "Today's menu", headline: "Fresh from our kitchen", sub: "Order before 2pm for same-day delivery.", cta: "Order now", points: ["Jollof rice | ₦3,500", "Fried rice | ₦3,500", "Small chops | ₦5,000", "Chapman | ₦1,500"], stat: "" } },
  event: { accent: "aurora", type: "elegant", pattern: "rings", copy: { kicker: "You're invited", headline: "Pop-up sale this Saturday", sub: "", cta: "Save the date", points: ["Lekki Phase 1, Lagos", "11am to 6pm"], stat: "Sat 14 Dec" } },
};

export async function signaturePreview(userId: string, signatureId: string, colour?: string | null) {
  const sig = signatureById(signatureId);
  if (!sig) return null;
  const host = (process.env.NEXT_PUBLIC_APP_URL || "https://knotfy.com").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const u = await db.user.findUnique({ where: { id: userId }, select: { links: { select: { slug: true, photos: { where: { kind: "photo" }, select: { id: true }, orderBy: { position: "asc" }, take: 2 } }, orderBy: { createdAt: "asc" }, take: 1 } } });
  const l = u?.links[0];
  const b = await sellerBrand(userId, undefined, l ? `${host}/${l.slug}` : host);
  if (!b) return null;
  const sample = SAMPLES[sig.layout];
  return renderPost({
    layout: sig.layout, copy: sample.copy, brand: b.brand, accent: isAccent(colour) ? colour : sample.accent, type: sample.type, pattern: sample.pattern,
    photos: await photosFor(userId, (l?.photos ?? []).map((x) => x.id)), headers: { "Cache-Control": "private, max-age=3600" },
  });
}
