import { CTASection, DashboardSection, FAQ, HowItWorks, PageHero } from "@/components/marketing/sections";
import { CompareSection, FaqList, FeatureRows, HeroActions, HeroNotes, TrustStrip, UseCases } from "@/components/marketing/rich";

export const metadata = {
  title: "Product · Knotfy",
  description: "A professional WhatsApp link for your business, tracked links for every place you post, chat tags, sales from screenshots, a profile page buyers trust, ban protection, a customer book and a weekly money report.",
};

export default function ProductPage() {
  return (
    <>
      <PageHero eyebrow="Product" title={<>Everything you need to sell smarter on <span className="text-money">WhatsApp.</span></>} sub="A professional WhatsApp link that buyers actually tap, a business page they trust, tracking that shows which post sold, an AI agent and ads we run for you. All in one place.">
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
