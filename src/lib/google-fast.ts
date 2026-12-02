import "server-only";
import { db } from "./db";
import { googleListed } from "./plans";

const QUEUE_CAP = 10; // about what Google lets us request by hand in a day

/**
 * Who gets "Put me on Google": sellers on Google (paid or given Pro/Business) who were given a plan by the
 * team or a campaign offer, plus paying Pro/Business sellers when the founder switches that on. Never
 * trials or Starter (their pages aren't on Google). Hidden while 10 requests are waiting.
 */
export async function googleFastEligible(user: Parameters<typeof googleListed>[0] & { id: string; campaignAt?: Date | null }) {
  if (!googleListed(user)) return false;
  const given = !!(user.giftEndsAt && user.giftEndsAt.getTime() > Date.now()) || !!user.campaignAt;
  if (!given) {
    const s = await db.setting.findUnique({ where: { key: "google:fast:paid" } }).catch(() => null);
    if (s?.value !== "on") return false;
  }
  return (await db.indexRequest.count({ where: { status: "pending" } })) < QUEUE_CAP;
}


/**
 * Before a page is sent to Google it must look complete and unique: a profile picture, real product
 * photos, named and priced products, a proper description, where they are, what they sell and a social.
 */
export type ReadyItem = { key: string; label: string; done: boolean };
export async function profileReadiness(linkId: string): Promise<ReadyItem[]> {
  const l = await db.link.findUnique({ where: { id: linkId }, select: { bio: true, city: true, category: true, socials: true, instagram: true, tiktok: true, photos: { select: { kind: true, name: true, price: true } } } });
  if (!l) return [];
  const { readSocials } = await import("./socials");
  const photos = l.photos.filter((p) => p.kind === "photo");
  return [
    { key: "logo", label: "A profile picture or logo", done: l.photos.some((p) => p.kind === "logo") },
    { key: "photos", label: "At least 3 product photos (the first is your cover)", done: photos.length >= 3 },
    { key: "products", label: "At least 2 products with a name and price", done: photos.filter((p) => p.name && p.price != null).length >= 2 },
    { key: "bio", label: "A description of your business (2 sentences or more)", done: l.bio.trim().length >= 60 },
    { key: "city", label: "Your city", done: l.city.trim().length >= 2 },
    { key: "category", label: "What you sell (category)", done: !!l.category && l.category !== "other" },
    { key: "social", label: "At least one social account", done: readSocials(l.socials, { instagram: l.instagram ?? undefined, tiktok: l.tiktok ?? undefined }).length > 0 },
  ];
}
