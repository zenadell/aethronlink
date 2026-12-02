import type { Metadata } from "next";
import { ExploreView } from "@/components/explore/explore-view";

export const metadata: Metadata = {
  title: "Explore trusted WhatsApp sellers · Knotfy",
  description: "Knotfy Explore lists real businesses that sell on WhatsApp, with delivery, payment and refund terms up front. It's part of Knotfy, the platform Nigerian sellers use for a branded WhatsApp link, a trusted business page, sales tracking, an AI assistant and ads.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ city?: string; q?: string }> }) {
  const { city, q } = await searchParams;
  return <ExploreView city={city?.slice(0, 40)} q={q?.slice(0, 60)} />;
}
