import { CTASection, DashboardSection, Explore, Hero, HowItWorks, Marquee, Statement } from "@/components/marketing/sections";
import { StatsSection } from "@/components/marketing/stats";
import { ReviewsSection } from "@/components/marketing/reviews";

export const revalidate = 600;

export default function Home() {
  return (
    <>
      <Hero />
      <Marquee />
      <Statement />
      <DashboardSection />
      <HowItWorks />
      <StatsSection />
      <ReviewsSection />
      <Explore />
      <CTASection />
    </>
  );
}
