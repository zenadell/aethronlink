import Link from "next/link";
import { CTASection, DashboardSection, FeaturesBento, HowItWorks, PageHero } from "@/components/marketing/sections";
import { Reveal } from "@/components/motion";

export const metadata = {
  title: "Product · Knotfy",
  description: "WhatsApp links that tag every chat with where it came from, a profile page buyers trust, ban protection and a weekly money report.",
};

const PROFILE = [
  ["Your logo and photos", "A cover photo, your logo and up to six product pictures, so buyers see real work before they chat."],
  ["Every social in one place", "Instagram, TikTok, Facebook, X, YouTube and more, each with its icon, so buyers can check you out."],
  ["Facts we can confirm", "How long you've sold with Knotfy and kept the same number. The kind of proof that makes buyers pay."],
  ["A preview that shows your brand", "Paste your link on WhatsApp and it shows your photo, name and tagline, not a bare web address."],
];

export default function ProductPage() {
  return (
    <>
      <PageHero eyebrow="Product" title="Know where every sale comes from." sub="One link for your business, a different version for every place you post, and a dashboard that shows which one brings the money." />
      <DashboardSection />
      <FeaturesBento />
      <section className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="text-[17px] font-semibold text-brand">Profile page</p>
          <h2 className="mt-2 text-[40px] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-[60px]">A page buyers trust before they chat.</h2>
        </Reveal>
        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {PROFILE.map(([t, b], i) => (
            <Reveal key={t} delay={i * 60} className="rounded-[24px] bg-[#f5f5f7] p-7">
              <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">{t}</h3>
              <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{b}</p>
            </Reveal>
          ))}
        </div>
        <p className="mt-8 text-center text-[15px] text-muted">See one live: <Link href="/explore" className="font-medium text-ink underline-offset-4 hover:underline">browse sellers on Knotfy Explore</Link>.</p>
      </section>
      <HowItWorks />
      <CTASection />
    </>
  );
}
