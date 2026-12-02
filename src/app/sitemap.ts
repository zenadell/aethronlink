import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/categories";
import { getListings, listingPlaces } from "@/lib/explore";
import { POSTS } from "@/lib/blog";
import { db } from "@/lib/db";
import { access } from "@/lib/plans";

/** Every live seller page (not only Explore listings), so a search for a business name finds its Knotfy page. */
async function livePages() {
  const links = await db.link.findMany({
    where: { status: "active", listing: { not: "rejected" }, user: { suspendedAt: null } },
    select: { slug: true, updatedAt: true, user: { select: { plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, tier: true, createdAt: true } } },
    take: 45000,
  });
  return links.filter((l) => access(l.user as never).linksLive);
}

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const [listings, places, pages] = await Promise.all([getListings({ take: 5000 }).catch(() => []), listingPlaces().catch(() => ({ cities: [], pairs: [] })), livePages().catch(() => [])]);
  const listed = new Set(listings.map((l) => l.slug));
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    ...["/product", "/agent", "/ads", "/pricing", "/about", "/contact", "/blog"].map((u) => ({ url: `${base}${u}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...POSTS.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.date, changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${base}/explore`, changeFrequency: "daily", priority: 0.9 },
    ...CATEGORIES.filter((c) => listings.some((l) => l.category === c.key)).map((c) => ({ url: `${base}/explore/${c.key}`, changeFrequency: "daily" as const, priority: 0.6 })),
    ...places.cities.map((c) => ({ url: `${base}/explore/all/${c.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...places.pairs.map((p) => ({ url: `${base}/explore/${p.category}/${p.city}`, changeFrequency: "daily" as const, priority: 0.7 })),
    // lastModified tells Google which seller pages changed, so it re-reads those first (Google retired sitemap
    // "pings"; Search Console reads this file regularly and Bing also gets an instant IndexNow ping).
    ...listings.map((l) => ({ url: `${base}/p/${l.slug}`, lastModified: new Date(parseInt(l.v, 36)), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...pages.filter((l) => !listed.has(l.slug)).map((l) => ({ url: `${base}/p/${l.slug}`, lastModified: l.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
    { url: `${base}/llms.txt`, changeFrequency: "daily" as const, priority: 0.3 },
  ];
}
