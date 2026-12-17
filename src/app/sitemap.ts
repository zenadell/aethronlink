import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/categories";
import { getListings, listingPlaces } from "@/lib/explore";
import { POSTS } from "@/lib/blog";
import { db } from "@/lib/db";
import { googleProducts } from "@/lib/plans";
import { onGoogle, READY_SELECT } from "@/lib/google-fast";
import { featureOn } from "@/lib/features";

/** Every seller page Google may show (Pro and Business; in early days also complete trial and Starter pages). */
async function livePages() {
  const links = await db.link.findMany({
    where: { status: "active", listing: { not: "rejected" }, user: { suspendedAt: null } },
    select: { ...READY_SELECT, slug: true, updatedAt: true, photos: { select: { id: true, kind: true, name: true, price: true }, orderBy: { position: "asc" } }, user: { select: { plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, tier: true, createdAt: true } } },
    take: 45000,
  });
  const early = await featureOn("googleEveryone").catch(() => false);
  const keep = await Promise.all(links.map((l) => onGoogle(l.user as never, l, early)));
  // Current photos only (logo and products, up to 10), so Google swaps out pictures a seller removed or replaced.
  return links.filter((_, i) => keep[i]).map((l) => ({ ...l, gallery: l.photos.filter((p) => p.kind === "photo" || p.kind === "logo").slice(0, 10) }));
}

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const [listings, places, pages] = await Promise.all([getListings({ take: 5000 }).catch(() => []), listingPlaces().catch(() => ({ cities: [], pairs: [] })), livePages().catch(() => [])]);
  const listed = new Set(listings.map((l) => l.slug));
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    ...["/product", "/agent", "/ads", "/pricing", "/about", "/contact", "/blog"].map((u) => ({ url: `${base}${u}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...POSTS.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.updated ?? p.date, images: [`${base}/blog/${p.slug}/cover.jpg`], changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${base}/explore`, changeFrequency: "daily", priority: 0.9 },
    ...CATEGORIES.filter((c) => listings.some((l) => l.category === c.key)).map((c) => ({ url: `${base}/explore/${c.key}`, changeFrequency: "daily" as const, priority: 0.6 })),
    ...places.cities.map((c) => ({ url: `${base}/explore/all/${c.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...places.pairs.map((p) => ({ url: `${base}/explore/${p.category}/${p.city}`, changeFrequency: "daily" as const, priority: 0.7 })),
    // lastModified tells Google which seller pages changed, so it re-reads those first (Google retired sitemap
    // "pings"; Search Console reads this file regularly and Bing also gets an instant IndexNow ping).
    // Current photos only, so Google swaps out pictures a seller removed or replaced.
    ...pages.map((l) => ({ url: `${base}/p/${l.slug}`, lastModified: l.updatedAt, changeFrequency: "weekly" as const, priority: listed.has(l.slug) ? 0.8 : 0.7, images: l.gallery.map((ph) => `${base}/api/photo/${ph.id}`) })),
    // Business: one page per named product.
    ...pages.filter((l) => googleProducts(l.user as never)).flatMap((l) => l.gallery.filter((ph) => ph.kind === "photo" && ph.name).map((ph) => ({ url: `${base}/p/${l.slug}/item/${ph.id}`, lastModified: l.updatedAt, changeFrequency: "weekly" as const, priority: 0.6, images: [`${base}/api/photo/${ph.id}`] }))),
    { url: `${base}/llms.txt`, changeFrequency: "daily" as const, priority: 0.3 },
  ];
}
