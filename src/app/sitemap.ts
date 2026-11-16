import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/categories";
import { getListings } from "@/lib/explore";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const listings = await getListings({ take: 5000 }).catch(() => []);
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/explore`, changeFrequency: "daily", priority: 0.9 },
    ...CATEGORIES.map((c) => ({ url: `${base}/explore/${c.key}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...listings.map((l) => ({ url: `${base}/p/${l.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
