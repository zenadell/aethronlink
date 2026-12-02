"use server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CATEGORIES } from "@/lib/categories";

/**
 * Guided setup: look at the seller's photos (small copies) and suggest a name for each product, a short
 * description of the business and its category. The seller checks and edits everything before saving.
 * Free (it's part of getting started), limited to 8 looks a day per account.
 */
export async function suggestFromPhotos(input: { business: string; city: string; images: string[]; about?: string; category?: string }): Promise<{ category: string; bio: string; names: string[] } | null> {
  const user = await requireUser();
  const images = input.images.filter((u) => /^data:image\/jpeg;base64,/.test(u) && u.length < 200_000).slice(0, 6);
  const about = (input.about ?? "").trim().slice(0, 300);
  if (!images.length && !about) return null;
  const key = `setupai:${user.id}:${new Date().toISOString().slice(0, 10)}`;
  const used = Number((await db.setting.findUnique({ where: { key } }).catch(() => null))?.value ?? 0);
  if (used >= 8) return null;
  await db.setting.upsert({ where: { key }, create: { key, value: "1" }, update: { value: String(used + 1) } }).catch(() => null);

  const { askJSON } = await import("@/lib/ai");
  const keys: string[] = CATEGORIES.map((c) => c.key);
  const r = await askJSON(
    z.object({ category: z.string(), bio: z.string(), names: z.array(z.string()) }),
    "You help small businesses that sell on WhatsApp set up their page. Be plain, specific and short. Never invent prices, awards, years in business, delivery promises or claims you can't see.",
    {
      text: `Business name: ${input.business.slice(0, 60)}${input.city ? `\nLocation: ${input.city.slice(0, 60)}` : ""}${input.category ? `\nWhat they sell: ${input.category.slice(0, 60)}` : ""}${about ? `\nIn their words: ${about}` : ""}
${images.length ? `These ${images.length} photos are what the business sells, in order.` : "There are no photos; return an empty names list."}
1. names: one short product name per photo (2 to 5 words, like "Brown leather tote bag" or "Red velvet cake"), in the same order. If a photo isn't a product, write a fitting short label.
2. bio: two short sentences (max 240 characters) starting with the business name and exactly what they sell, mentioning main products and location if known (words buyers search on Google), ending with an invitation to order on WhatsApp. Warm and simple; no emojis, hashtags or invented facts.
3. category: the best fit from exactly this list: ${keys.join(", ")}.`,
      images,
    },
    { effort: "low", maxTokens: 400, name: "setup_from_photos" },
  ).catch(() => null);
  if (!r) return null;
  return {
    category: keys.includes(r.category) ? r.category : "",
    bio: r.bio.replace(/\s+/g, " ").trim().slice(0, 200),
    names: images.map((_, i) => (r.names[i] ?? "").replace(/\s+/g, " ").trim().slice(0, 60)),
  };
}
