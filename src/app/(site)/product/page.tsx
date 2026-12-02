import { CTASection, DashboardSection, FAQ, HowItWorks, PageHero } from "@/components/marketing/sections";
import { CompareSection, FaqList, FeatureRows, HeroActions, HeroNotes, TrustStrip, UseCases } from "@/components/marketing/rich";

export const metadata = {
  title: "The WhatsApp seller growth platform · Knotfy",
  description: "Not a marketplace: Knotfy gives WhatsApp sellers one premium business profile for products, socials and ordering, plus buyer-trust tools, tracked links, sales insights, AI support, promotion and backup-number protection.",
};

export default function ProductPage() {
  return (
    <>
      <PageHero eyebrow="Product" title={<>Everything you need to sell smarter on <span className="text-money">WhatsApp.</span></>} sub="One professional link to your profile, socials and WhatsApp, a page buyers trust, tracking that shows which post sold, an AI assistant and ads we run for you. All in one place.">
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
