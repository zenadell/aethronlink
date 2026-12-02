import { AgentSection, CTASection, DashboardSection, FAQSection, FeaturesBento, Hero, HowItWorks, Marquee, PricingSection, Statement } from "@/components/marketing/sections";
import { AdsSection, BeforeAfter, LinkSection, PainPoints, PlatformSection, TrustStrip, UseCases } from "@/components/marketing/rich";
import { StatsSection } from "@/components/marketing/stats";
import { ReviewsSection } from "@/components/marketing/reviews";
import { FeaturedSellers } from "@/components/marketing/featured";

export const revalidate = 600;

export default function Home() {
  return (
    <>
      <Hero />
      <FeaturedSellers />
      <Marquee />
      <Statement />
      <LinkSection />
      <PlatformSection />
      <StatsSection />
      <PainPoints />
      <DashboardSection />
      <FeaturesBento />
      <HowItWorks />
      <AgentSection />
      <AdsSection />
      <UseCases />
      <BeforeAfter />
      <ReviewsSection />
      <PricingSection />
      <TrustStrip />
      <FAQSection />
      <CTASection />
    </>
  );
}
