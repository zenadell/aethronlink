import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { ExploreView } from "@/components/explore/explore-view";
import { getListings } from "@/lib/explore";

type P = { params: Promise<{ category: string }>; searchParams: Promise<{ city?: string; q?: string }> };

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { category } = await params, { city } = await searchParams;
  const name = categoryName(category);
  // An empty category is a thin page: keep it out of Google so it can't misdescribe Knotfy.
  const count = (await getListings({ category, city, take: 1 }).catch(() => [])).length;
  return {
    title: `${name}${city ? ` in ${city}` : ""} on WhatsApp · Knotfy Explore`,
    description: `Trusted ${name.toLowerCase()} sellers${city ? ` in ${city}` : ""} you can chat with on WhatsApp, listed on Knotfy Explore. Knotfy is the platform Nigerian businesses use to sell on WhatsApp: a branded link, a trusted business page and sales tracking.`,
    robots: { index: count > 0 && !city, follow: true },
  };
}

export default async function Page({ params, searchParams }: P) {
  const { category } = await params;
  if (!CATEGORIES.some((c) => c.key === category)) notFound();
  const { city, q } = await searchParams;
  return <ExploreView category={category} city={city?.slice(0, 40)} q={q?.slice(0, 60)} />;
}
