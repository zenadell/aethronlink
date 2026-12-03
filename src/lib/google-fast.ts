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
  // Early days ("Google for every complete page"): trial and Starter sellers get the same help as Pro.
  const { access } = await import("./plans");
  const early = !googleListed(user) && access(user).linksLive && (await (await import("./features")).featureOn("googleEveryone").catch(() => false));
  if (!googleListed(user) && !early) return false;
  const given = early || !!(user.giftEndsAt && user.giftEndsAt.getTime() > Date.now()) || !!user.campaignAt;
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
export type ReadyItem = { key: string; label: string; done: boolean; href: string };
// Plain words: many sellers have never used a dashboard. Each item opens the exact field with a tip.
const guide = (k: string) => `/dashboard/profile?guide=${k}`;
type ReadyInput = { bio: string; city: string; category: string | null; categoryLabel: string; socials: string; instagram: string | null; tiktok: string | null; photos: { kind: string; name: string | null; price: number | null }[] };
export const READY_SELECT = { bio: true, city: true, category: true, categoryLabel: true, socials: true, instagram: true, tiktok: true, photos: { select: { kind: true, name: true, price: true } } } as const;

export async function readinessFrom(l: ReadyInput): Promise<ReadyItem[]> {
  const { readSocials } = await import("./socials");
  const photos = l.photos.filter((p) => p.kind === "photo");
  return [
    { key: "logo", label: "Add your logo or a photo of you", done: l.photos.some((p) => p.kind === "logo"), href: guide("logo") },
    { key: "photos", label: "Add 3 photos of what you sell", done: photos.length >= 3, href: guide("photos") },
    { key: "products", label: "Give 2 of your products a name and price", done: photos.filter((p) => p.name && p.price != null).length >= 2, href: guide("products") },
    { key: "bio", label: "Say what your business does (we can write it for you)", done: l.bio.trim().length >= 60, href: guide("bio") },
    { key: "city", label: "Add your city", done: l.city.trim().length >= 2, href: guide("city") },
    { key: "category", label: "Choose what you sell", done: !!l.category && (l.category !== "other" || l.categoryLabel.trim().length > 1), href: guide("category") },
    { key: "social", label: "Add your Instagram, TikTok or Facebook", done: readSocials(l.socials, { instagram: l.instagram ?? undefined, tiktok: l.tiktok ?? undefined }).length > 0, href: guide("social") },
  ];
}

export async function profileReadiness(linkId: string): Promise<ReadyItem[]> {
  const l = await db.link.findUnique({ where: { id: linkId }, select: READY_SELECT });
  return l ? readinessFrom(l) : [];
}

/**
 * May Google show this seller's page? Paid or given Pro/Business: always. While "Google for every
 * complete page" is on (early days), also trials and Starter, but only once the page is complete, so
 * Google only ever sees finished, useful pages.
 */
export async function onGoogle(u: Parameters<typeof googleListed>[0], link: string | ReadyInput, early?: boolean) {
  if (googleListed(u)) return true;
  const { access } = await import("./plans");
  if (!access(u).linksLive) return false;
  if (!(early ?? (await (await import("./features")).featureOn("googleEveryone").catch(() => false)))) return false;
  const items = typeof link === "string" ? await profileReadiness(link) : await readinessFrom(link);
  return items.length > 0 && items.every((i) => i.done);
}
