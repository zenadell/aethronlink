import type { Metadata } from "next";
import { ExploreView } from "@/components/explore/explore-view";

export const metadata: Metadata = {
  title: "Explore trusted WhatsApp sellers · AethronLink",
  description: "Find real businesses that sell on WhatsApp, with delivery, payment and refund terms up front. Fashion, food, beauty, gadgets, shortlets and more.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ city?: string; q?: string }> }) {
  const { city, q } = await searchParams;
  return <ExploreView city={city?.slice(0, 40)} q={q?.slice(0, 60)} />;
}
