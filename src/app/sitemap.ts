import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/categories";
import { getListings, listingPlaces } from "@/lib/explore";
import { POSTS } from "@/lib/blog";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const [listings, places] = await Promise.all([getListings({ take: 5000 }).catch(() => []), listingPlaces().catch(() => ({ cities: [], pairs: [] }))]);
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
    { url: `${base}/llms.txt`, changeFrequency: "daily" as const, priority: 0.3 },
  ];
}
