import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { ExploreView } from "@/components/explore/explore-view";

type P = { params: Promise<{ category: string }>; searchParams: Promise<{ city?: string; q?: string }> };

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { category } = await params, { city } = await searchParams;
  const name = categoryName(category);
  return { title: `${name}${city ? ` in ${city}` : ""} on WhatsApp · AethronLink Explore`, description: `Trusted ${name.toLowerCase()} sellers${city ? ` in ${city}` : ""} you can chat with on WhatsApp. Delivery, payment and refund terms up front.` };
}

export default async function Page({ params, searchParams }: P) {
  const { category } = await params;
  if (!CATEGORIES.some((c) => c.key === category)) notFound();
  const { city, q } = await searchParams;
  return <ExploreView category={category} city={city?.slice(0, 40)} q={q?.slice(0, 60)} />;
}
