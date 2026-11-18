import { CTASection, DashboardSection, FAQ, HowItWorks, PageHero } from "@/components/marketing/sections";
import { CompareSection, FaqList, FeatureRows, HeroActions, HeroNotes, TrustStrip, UseCases } from "@/components/marketing/rich";

export const metadata = {
  title: "Product · Knotfy",
  description: "Tracked WhatsApp links for every place you post, chat tags, sales from screenshots, a profile page buyers trust, ban protection, a customer book and a weekly money report.",
};

export default function ProductPage() {
  return (
    <>
      <PageHero eyebrow="Product" title={<>Everything you need to sell smarter on <span className="text-money">WhatsApp.</span></>} sub="One link for your business, a version for every place you post, and a dashboard that shows which one brings the money. Plus the tools that make buyers trust you and pay.">
        <HeroActions />
        <HeroNotes />
      </PageHero>
      <FeatureRows />
      <DashboardSection />
      <UseCases />
      <CompareSection />
      <HowItWorks />
      <TrustStrip />
      <FaqList items={FAQ} />
      <CTASection />
    </>
  );
}
