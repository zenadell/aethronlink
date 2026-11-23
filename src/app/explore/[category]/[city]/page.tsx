import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { listingPlaces } from "@/lib/explore";
import { ExploreView } from "@/components/explore/explore-view";

/**
 * Landing pages per category and city (/explore/fashion/lagos) and per city (/explore/all/lagos):
 * the pages people and AI assistants find for "best bags in Lagos", listed in the sitemap and llms.txt.
 */
type P = { params: Promise<{ category: string; city: string }>; searchParams: Promise<{ q?: string }> };
export const revalidate = 600;

async function resolve(category: string, city: string) {
  if (category !== "all" && !CATEGORIES.some((c) => c.key === category)) return null;
  const { cities, pairs } = await listingPlaces();
  const known = cities.find((c) => c.slug === city);
  const hasSellers = category === "all" ? !!known : pairs.some((p) => p.category === category && p.city === city);
  const name = known?.name ?? city.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return { category: category === "all" ? undefined : category, city: name, known: hasSellers };
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await params;
  const r = await resolve(p.category, p.city);
  if (!r) return { title: "Not found" };
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const what = r.category ? categoryName(r.category) : "Trusted sellers";
  return {
    title: `${what} in ${r.city} on WhatsApp · Knotfy Explore`,
    description: `${r.category ? `Trusted ${categoryName(r.category).toLowerCase()} sellers` : "Trusted sellers"} in ${r.city} you can chat with on WhatsApp, listed on Knotfy Explore. Knotfy is the platform Nigerian businesses use to sell on WhatsApp: a branded link, a trusted business page and sales tracking.`,
    alternates: { canonical: `${app}/explore/${p.category}/${p.city}` },
    robots: { index: r.known, follow: true },
  };
}

export default async function Page({ params, searchParams }: P) {
  const p = await params;
  const r = await resolve(p.category, p.city);
  if (!r) notFound();
  const { q } = await searchParams;
  return <ExploreView category={r.category} city={r.city} q={q?.slice(0, 60)} />;
}
