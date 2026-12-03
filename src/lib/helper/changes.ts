import "server-only";
import { revalidatePath } from "next/cache";
import { db } from "../db";
import { CATEGORIES } from "../categories";

/**
 * Small, careful changes the helper makes for a seller after they tap "Do it": one field at a time,
 * never touching anything else on their page. Every change is shown to them first and refreshes their page.
 */
export const PROMISE_FIELDS = { deliveryTime: "how long delivery takes", deliveryAreas: "where you deliver", paymentMethods: "how buyers pay", refundPolicy: "your refund rule" } as const;
export type PromiseField = keyof typeof PROMISE_FIELDS;

const done = (slug: string) => { revalidatePath("/dashboard", "layout"); revalidatePath(`/p/${slug}`); };
const clip = (v: string, n: number) => v.replace(/\s+/g, " ").trim().slice(0, n);

export async function setCity(linkId: string, slug: string, city: string) {
  const c = clip(city, 60);
  if (c.length < 2) return { error: "Tell me your city, like “Lekki, Lagos”." };
  await db.link.update({ where: { id: linkId }, data: { city: c } }); done(slug);
  return { ok: `Your city is now “${c}”. Buyers near you can find you.` };
}

export async function setCategory(linkId: string, slug: string, value: string) {
  const v = value.trim().toLowerCase();
  const hit = CATEGORIES.find((c) => c.key === v || c.name.toLowerCase() === v || c.name.toLowerCase().includes(v));
  const data = hit && hit.key !== "other" ? { category: hit.key, categoryLabel: "" } : { category: "other", categoryLabel: clip(value, 40) };
  if (!hit && data.categoryLabel.length < 2) return { error: "Tell me what you sell, like “bags” or “wigs”." };
  await db.link.update({ where: { id: linkId }, data }); done(slug);
  return { ok: `Saved: you sell ${hit && hit.key !== "other" ? hit.name : data.categoryLabel}.` };
}

export async function setMessage(linkId: string, slug: string, message: string) {
  const m = clip(message, 300);
  if (m.length < 4) return { error: "Tell me what buyers should say when they tap Order on WhatsApp." };
  await db.link.update({ where: { id: linkId }, data: { message: m } }); done(slug);
  return { ok: `Buyers will now start with: “${m}”` };
}

export async function setPromise(linkId: string, slug: string, field: PromiseField, value: string) {
  const max = field === "refundPolicy" ? 400 : field === "deliveryTime" ? 120 : 200;
  const v = clip(value, max);
  if (v.length < 2) return { error: `Tell me ${PROMISE_FIELDS[field]}.` };
  await db.link.update({ where: { id: linkId }, data: { [field]: v } }); done(slug);
  return { ok: `Saved ${PROMISE_FIELDS[field]}: “${v}”.` };
}

export async function setBio(linkId: string, slug: string, bio: string) {
  const b = bio.trim().slice(0, 280);
  if (b.length < 20) return { error: "That description is too short." };
  await db.link.update({ where: { id: linkId }, data: { bio: b } }); done(slug);
  return { ok: "Your description is saved and showing on your page." };
}

/** Name and/or price a product: n = its number on their page (1 = the first photo, the cover). */
export async function setProduct(linkId: string, slug: string, n: number, name: string, price: string) {
  const photos = await db.linkPhoto.findMany({ where: { linkId, kind: "photo" }, orderBy: { position: "asc" }, select: { id: true, name: true } });
  if (!photos.length) return { error: "Add a product photo first (Profile → Add photo)." };
  const p = photos[Math.max(0, Math.min(photos.length - 1, (n || 1) - 1))];
  const num = Number(price.replace(/[^0-9.]/g, ""));
  const data: { name?: string; price?: number } = {};
  if (name.trim()) data.name = clip(name, 80);
  if (price.trim() && Number.isFinite(num) && num > 0) data.price = Math.round(num * 100);
  if (!Object.keys(data).length) return { error: "Tell me the product's name or price." };
  await db.linkPhoto.update({ where: { id: p.id }, data }); done(slug);
  return { ok: `Product ${Math.max(1, Math.min(photos.length, n || 1))} saved${data.name ? `: ${data.name}` : ""}${data.price ? ` at ${price.trim()}` : ""}.` };
}
