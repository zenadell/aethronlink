import { AgentSection, CTASection, DashboardSection, FAQSection, FeaturesBento, Hero, HowItWorks, Marquee, PricingSection, Statement } from "@/components/marketing/sections";
import { BeforeAfter, PainPoints, TrustStrip, UseCases } from "@/components/marketing/rich";
import { StatsSection } from "@/components/marketing/stats";
import { ReviewsSection } from "@/components/marketing/reviews";

export const revalidate = 600;

export default function Home() {
  return (
    <>
      <Hero />
      <Marquee />
      <Statement />
      <StatsSection />
      <PainPoints />
      <DashboardSection />
      <FeaturesBento />
      <HowItWorks />
      <AgentSection />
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
