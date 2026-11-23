import { CTASection, PageHero, PricingSection } from "@/components/marketing/sections";
import { BILLING_FAQ, FaqList, HeroNotes, PaysForItself, PlanCompare, TrustStrip } from "@/components/marketing/rich";

export const revalidate = 600;

export const metadata = {
  title: "Pricing · Knotfy",
  description: "Start free for 7 days. Starter ₦3,000, Pro ₦5,500 and Business ₦10,000 a month. Yearly plans get two months free.",
};

export default function PricingPage() {
  return (
    <>
      <PageHero eyebrow="Pricing" title="Pays for itself with one extra sale." sub="Every account starts with 7 days of Pro, free. Cancel any time before it ends and you pay nothing.">
        <HeroNotes items={["7 days of Pro free", "2 months free on yearly", "Card, transfer or USSD"]} />
      </PageHero>
      <PricingSection bare />
      <PaysForItself />
      <PlanCompare />
      <TrustStrip />
      <FaqList title="Billing questions." items={BILLING_FAQ} />
      <CTASection />
    </>
  );
}
