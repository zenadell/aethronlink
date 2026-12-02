import "server-only";
import { db } from "./db";
import { access } from "./plans";
import { categoryName } from "./categories";

/** Featured sellers on knotfy.com: Pro/Business pages the founder approved, for a week at a time. */
export const FEATURE_DAYS = 7;
export const FALLBACK_SLUG = "uckayle"; // the partner page shown while nobody is featured

export type FeaturedCard = { slug: string; title: string; line: string; logo: string | null; cover: string | null; products: string[] };

async function card(linkId: string): Promise<FeaturedCard | null> {
  const l = await db.link.findUnique({ where: { id: linkId }, select: { slug: true, title: true, city: true, category: true, categoryLabel: true, status: true, photos: { select: { id: true, kind: true }, orderBy: { position: "asc" } } } });
  if (!l || l.status !== "active") return null;
  const photos = l.photos.filter((p) => p.kind === "photo").map((p) => p.id);
  const kind = l.category && l.category !== "other" ? categoryName(l.category) : l.categoryLabel;
  return { slug: l.slug, title: l.title, line: [kind, l.city].filter(Boolean).join(" · "), logo: l.photos.find((p) => p.kind === "logo")?.id ?? null, cover: photos[0] ?? null, products: photos.slice(1, 4) };
}

/** Up to 3 live featured sellers (or the partner page if none). */
export async function featuredSellers(): Promise<{ cards: FeaturedCard[]; live: boolean }> {
  const now = new Date();
  await db.featuredRequest.updateMany({ where: { status: "live", endsAt: { lt: now } }, data: { status: "ended" } }).catch(() => null);
  const live = await db.featuredRequest.findMany({ where: { status: "live", endsAt: { gt: now } }, orderBy: { startsAt: "desc" }, take: 3 }).catch(() => []);
  const cards = (await Promise.all(live.map((r) => card(r.linkId)))).filter((c): c is FeaturedCard => !!c);
  if (cards.length) return { cards, live: true };
  const fb = await db.link.findUnique({ where: { slug: FALLBACK_SLUG }, select: { id: true } }).catch(() => null);
  const f = fb ? await card(fb.id) : null;
  return { cards: f ? [f] : [], live: false };
}

/** Pro or Business, paid or given by the team (not a free trial). */
export function canBeFeatured(u: Parameters<typeof access>[0]) {
  const a = access(u);
  return a.linksLive && a.state !== "trial" && (a.tier === "pro" || a.tier === "business");
}
