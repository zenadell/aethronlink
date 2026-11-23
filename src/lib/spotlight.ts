import "server-only";
import { db } from "./db";
import { listingPaths, pingIndexNow } from "./indexnow";

/**
 * "Top of Explore": a listed seller pays to appear first (marked Sponsored) on their category page, their
 * city pages and Explore. Pure margin for Knotfy (no ad spend); stacks on top of any time already bought.
 */
export const SPOTLIGHT_PACKS = [
  { id: "s7", days: 7, price: 200_000, label: "7 days" },
  { id: "s30", days: 30, price: 600_000, label: "30 days · save 30%" },
] as const;
export const spotlightPack = (id: unknown) => SPOTLIGHT_PACKS.find((p) => p.id === id) ?? null;

/** Idempotent on the Paystack reference (callback and webhook may both arrive). */
export async function activateSpotlight(p: { userId: string; linkId: string; pack: string; reference: string; paid: number }) {
  const pack = spotlightPack(p.pack);
  if (!pack || p.paid < pack.price) return false;
  if (await db.explorePromo.findUnique({ where: { reference: p.reference }, select: { id: true } })) return true;
  const link = await db.link.findFirst({ where: { id: p.linkId, userId: p.userId } });
  if (!link) return false;
  const startsAt = link.spotlightUntil && link.spotlightUntil > new Date() ? link.spotlightUntil : new Date();
  const endsAt = new Date(startsAt.getTime() + pack.days * 864e5);
  await db.$transaction([
    db.explorePromo.create({ data: { userId: p.userId, linkId: link.id, pack: pack.id, days: pack.days, price: p.paid, reference: p.reference, startsAt, endsAt } }),
    db.link.update({ where: { id: link.id }, data: { spotlightUntil: endsAt } }),
  ]).catch(() => null);
  pingIndexNow(listingPaths(link));
  return true;
}
