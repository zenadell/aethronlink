import "server-only";
import * as z from "zod/v4";
import { db } from "../db";
import { askJSON } from "../ai";
import { ACCENTS, isAccent, renderPost, type Accent, type Brand, type SignatureCopy, type SignatureLayout } from "../marketing/image";

/**
 * Signature designs: the same elegant design Knotfy uses for its own posts, made for a seller with
 * their name, logo, product photo, price and link. Drawn by our renderer (no image AI), so it's
 * instant and pixel-exact. The AI only writes the words and picks a colour. 1 poster credit; each
 * change asked for afterwards is 1 more.
 */

export const SIGNATURES = [
  { id: "sig-product", layout: "product", name: "Signature · Product" },
  { id: "sig-statement", layout: "statement", name: "Signature · Bold" },
  { id: "sig-stat", layout: "stat", name: "Signature · Big offer" },
  { id: "sig-steps", layout: "steps", name: "Signature · How to order" },
] as const satisfies readonly { id: string; layout: SignatureLayout; name: string }[];
export const signatureById = (id: string) => SIGNATURES.find((s) => s.id === id) ?? null;
export const SIGNATURE_COST = 1;

type Saved = { kind: "signature"; layout: SignatureLayout; copy: SignatureCopy; accent: Accent; photoId: string | null; linkId: string; link: string };

const CopySchema = z.object({
  kicker: z.string().describe("2-3 words above the headline, e.g. 'NEW ARRIVAL', 'THIS WEEK ONLY'"),
  headline: z.string().describe("The big words, max 7 words, punchy, no emojis"),
  sub: z.string().describe("One supporting line, max 16 words (delivery, quality, what makes it special) using only facts the seller gave"),
  cta: z.string().describe("Button, max 3 words, e.g. 'Order now', 'Chat to buy', 'DM to order'"),
  points: z.array(z.string()).describe("For the 'steps' layout: 3 short steps to order (max 6 words each). Else []"),
  stat: z.string().describe("For the 'stat' layout: a short TRUE offer like '30% OFF' (only if the old price makes it true), 'NEW', '2 FOR 1' (only if the seller said so), or the price. Else ''"),
  accent: z.enum(Object.keys(ACCENTS) as [Accent, ...Accent[]]).describe("Colour that suits the product. Solid: emerald, gold (luxury, jewellery, hair), rose (beauty, valentine), royal (gadgets), sunset (food), violet. Gradients: ocean (blue: gadgets, tech, clean, laundry), jade (green: fresh, health, plants), sunrise (purple to orange: beauty, fashion, events), aurora (teal: wellness, home), plum (purple with gold: luxury, nightlife)"),
});
const EditSchema = CopySchema.extend({
  layout: z.enum(["product", "statement", "stat", "steps"]).describe("Keep the current layout unless they asked for a different look"),
  reply: z.string().describe("One short friendly line saying what you changed"),
});

const RULES = (lang: string) => `You write the words for a small Nigerian business's promo poster. Short, confident, premium. ${lang === "pidgin" ? "Write in light, natural Nigerian Pidgin." : "Plain English."}
Never invent prices, discounts, stock levels, delivery promises or facts the seller didn't give. No emojis on the poster.`;

/** The seller's brand for the design: business name, logo and the tracked link it should show. */
export async function sellerBrand(userId: string, linkId: string | undefined, url: string): Promise<{ brand: Brand; linkId: string } | null> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { name: true, businessName: true, links: { select: { id: true, title: true }, orderBy: { createdAt: "asc" } } } });
  const l = u?.links.find((x) => x.id === linkId) ?? u?.links[0];
  if (!u || !l) return null;
  const logo = await db.linkPhoto.findFirst({ where: { linkId: l.id, kind: "logo" }, select: { data: true } });
  return { linkId: l.id, brand: { name: (u.businessName || l.title || u.name).slice(0, 32), logo: logo?.data ? `data:image/jpeg;base64,${Buffer.from(logo.data).toString("base64")}` : null, link: url } };
}

async function photo(userId: string, photoId: string | null) {
  if (!photoId) return null;
  const p = await db.linkPhoto.findFirst({ where: { id: photoId, link: { userId } }, select: { data: true } });
  return p?.data ? `data:image/jpeg;base64,${Buffer.from(p.data).toString("base64")}` : null;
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

/** A new Signature poster for the seller. */
export async function makeSignature(p: { userId: string; signatureId: string; linkId?: string; url: string; brief: string; price: string; oldPrice: string; lang: "english" | "pidgin"; photoId: string | null }) {
  const sig = signatureById(p.signatureId);
  if (!sig) return { ok: false as const, error: "That design isn't available." };
  const b = await sellerBrand(p.userId, p.linkId, p.url);
  if (!b) return { ok: false as const, error: "Create a link first." };
  const c = await askJSON(CopySchema, RULES(p.lang), `Business: ${b.brand.name}
Layout: ${sig.layout}${sig.layout === "product" ? " (a big product photo with the price on a tag)" : ""}
What the post is about: ${p.brief}
Price: ${p.price || "not given"}${p.oldPrice ? `\nOld price (it's a discount): ${p.oldPrice}` : ""}`, { effort: "low", maxTokens: 1200, name: "signature_copy" });
  if (!c) return { ok: false as const, error: "The AI couldn't write this one. Nothing was charged; try again." };
  const copy: SignatureCopy = { kicker: c.kicker, headline: c.headline, sub: c.sub, cta: c.cta, points: c.points, stat: c.stat, price: p.price, oldPrice: p.oldPrice };
  const saved: Saved = { kind: "signature", layout: sig.layout, copy, accent: c.accent, photoId: p.photoId, linkId: b.linkId, link: p.url };
  const png = await renderPost({ layout: sig.layout, copy, brand: b.brand, accent: c.accent, screenshot: await photo(p.userId, p.photoId) });
  return { ok: true as const, ...(await store(p.userId, png, saved)) };
}

/** A change to a Signature poster, by asking ("make it gold", "say free delivery in Lagos", "bigger price"). */
export async function editSignature(p: { userId: string; id: string; request: string; photoId?: string | null }) {
  const g = await db.posterAiGeneration.findFirst({ where: { id: p.id, userId: p.userId }, select: { record: true } });
  if (!g) return { ok: false as const, error: "That poster wasn't found." };
  const s = JSON.parse(g.record) as Saved;
  const e = await askJSON(EditSchema, `${RULES("english")}\nYou change an existing poster as the seller asks. Keep everything they didn't ask to change. Layouts: product (big photo + price tag), statement (big words), stat (one huge offer), steps (3 steps to order). If they ask for something you can't do (e.g. a different font), do the closest thing and say so.`,
    `Current poster:\n${JSON.stringify({ layout: s.layout, accent: s.accent, ...s.copy })}\n\nThe seller asks: ${p.request}`, { effort: "low", maxTokens: 1200, name: "signature_edit" });
  if (!e) return { ok: false as const, error: "The AI couldn't make that change. Nothing was charged; try saying it another way." };
  const b = await sellerBrand(p.userId, s.linkId, s.link);
  if (!b) return { ok: false as const, error: "That poster's link is gone." };
  const copy: SignatureCopy = { kicker: e.kicker, headline: e.headline, sub: e.sub, cta: e.cta, points: e.points, stat: e.stat, price: s.copy.price, oldPrice: s.copy.oldPrice };
  const photoId = p.photoId === undefined ? s.photoId : p.photoId;
  const saved: Saved = { ...s, layout: e.layout, copy, accent: isAccent(e.accent) ? e.accent : s.accent, photoId };
  const png = await renderPost({ layout: saved.layout, copy, brand: b.brand, accent: saved.accent, screenshot: await photo(p.userId, photoId) });
  return { ok: true as const, reply: e.reply, ...(await store(p.userId, png, saved, p.id)) };
}

/** A sample of each Signature design with the seller's own name, logo and first photo, for the picker. */
export async function signaturePreview(userId: string, signatureId: string, colour?: string | null) {
  const sig = signatureById(signatureId);
  if (!sig) return null;
  const host = (process.env.NEXT_PUBLIC_APP_URL || "https://knotfy.com").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const u = await db.user.findUnique({ where: { id: userId }, select: { links: { select: { slug: true, photos: { where: { kind: "photo" }, select: { id: true }, orderBy: { position: "asc" }, take: 1 } }, orderBy: { createdAt: "asc" }, take: 1 } } });
  const l = u?.links[0];
  const b = await sellerBrand(userId, undefined, l ? `${host}/${l.slug}` : host);
  if (!b) return null;
  const sample: Record<SignatureLayout, SignatureCopy> = {
    product: { kicker: "New arrival", headline: "Fresh stock just landed", sub: "Limited pieces. Chat us on WhatsApp to order yours.", cta: "Order now", points: [], stat: "", price: "₦25,000" },
    statement: { kicker: "This week only", headline: "Your best look starts here", sub: "Quality you can feel, delivered to your door.", cta: "Chat to buy", points: [], stat: "", price: "₦25,000", oldPrice: "₦32,000" },
    stat: { kicker: "Weekend sale", headline: "On everything in store", sub: "While stock lasts. Tap the link to order.", cta: "Shop now", points: [], stat: "20% OFF" },
    steps: { kicker: "How to order", headline: "Ordering is easy", sub: "", cta: "Order now", points: ["Pick your favourite", "Send us a DM", "We deliver to you"], stat: "" },
    phone: { kicker: "", headline: "", sub: "", cta: "", points: [], stat: "" },
  };
  const accent: Accent = isAccent(colour) ? colour : sig.layout === "product" ? "emerald" : sig.layout === "statement" ? "gold" : sig.layout === "stat" ? "rose" : "royal";
  return renderPost({ layout: sig.layout, copy: sample[sig.layout], brand: b.brand, accent, screenshot: await photo(userId, l?.photos[0]?.id ?? null), headers: { "Cache-Control": "private, max-age=3600" } });
}

/* ── "Design 3 posters": three Signature posters in different layouts and colours, one AI call, 1 credit ── */

const SetSchema = z.object({
  options: z.array(CopySchema.extend({ layout: z.enum(["product", "statement", "stat", "steps"]) })).describe("Exactly 3 posters, each a different layout AND a different accent colour"),
  caption: z.string().describe("A ready-to-post caption for WhatsApp Status / Instagram: 2-4 short lines, 0-3 emojis, ends with the link"),
});

export async function makeSignatureSet(p: { userId: string; linkId?: string; url: string; brief: string; price: string; oldPrice: string; lang: "english" | "pidgin"; photoId: string | null }) {
  const b = await sellerBrand(p.userId, p.linkId, p.url);
  if (!b) return { ok: false as const, error: "Create a link first." };
  const hasPhoto = !!p.photoId;
  const out = await askJSON(SetSchema, RULES(p.lang), `Business: ${b.brand.name}
What the post is about: ${p.brief}
Price: ${p.price || "not given"}${p.oldPrice ? `\nOld price (it's a discount): ${p.oldPrice}` : ""}
Has a product photo: ${hasPhoto ? "yes" : "no"}
Link for the caption: ${p.url}
Layouts: product (big product photo with the price tag; ${hasPhoto ? "use it as one of the 3" : "do NOT use, there's no photo"}), statement (big words + price), stat (one huge TRUE offer, only if there's a real one), steps (3 steps to order).`, { effort: "low", maxTokens: 2500, name: "signature_set" });
  if (!out) return { ok: false as const, error: "The AI couldn't write these. Nothing was charged; try again." };
  // Three different layouts; fill in if the AI repeated one.
  const order: SignatureLayout[] = hasPhoto ? ["product", "statement", "steps", "stat"] : ["statement", "steps", "stat"];
  const used = new Set<string>();
  const picks = out.options.filter((o) => (hasPhoto || o.layout !== "product") && !used.has(o.layout) && used.add(o.layout)).slice(0, 3);
  for (const l of order) { if (picks.length >= 3 || !out.options[0]) break; if (!used.has(l)) { used.add(l); picks.push({ ...out.options[0], layout: l as "product" }); } }
  const accents = Object.keys(ACCENTS) as Accent[];
  const shot = await photo(p.userId, p.photoId);
  const items: { id: string; image: string }[] = [];
  const seen = new Set<Accent>();
  for (const o of picks) {
    const accent: Accent = isAccent(o.accent) && !seen.has(o.accent) ? o.accent : accents.find((a) => !seen.has(a))!;
    seen.add(accent);
    const copy: SignatureCopy = { kicker: o.kicker, headline: o.headline, sub: o.sub, cta: o.cta, points: o.points, stat: o.layout === "stat" ? o.stat : "", price: p.price, oldPrice: p.oldPrice };
    if (o.layout === "stat" && !copy.stat) { copy.stat = p.price || "NEW"; }
    const saved: Saved = { kind: "signature", layout: o.layout, copy, accent, photoId: p.photoId, linkId: b.linkId, link: p.url };
    items.push(await store(p.userId, await renderPost({ layout: o.layout, copy, brand: b.brand, accent, screenshot: o.layout === "product" ? shot : null }), saved));
  }
  return { ok: true as const, items, caption: out.caption.includes(p.url) ? out.caption : `${out.caption.trim()}\n\n👉 ${p.url}` };
}
