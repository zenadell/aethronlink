import { CTASection, FAQSection, PageHero, PricingSection } from "@/components/marketing/sections";

export const metadata = {
  title: "Pricing · Knotfy",
  description: "Start free for 7 days. Starter ₦3,000, Pro ₦5,500 and Business ₦10,000 a month. Yearly plans get two months free.",
};

export default function PricingPage() {
  return (
    <>
      <PageHero eyebrow="Pricing" title="Pays for itself with one extra sale." sub="Every account starts with 7 days of Pro, free. Cancel any time before it ends and you pay nothing." />
      <PricingSection bare />
      <FAQSection />
      <CTASection />
    </>
  );
}
