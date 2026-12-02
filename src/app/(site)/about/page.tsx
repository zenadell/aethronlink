import Link from "next/link";
import { CTASection, PageHero } from "@/components/marketing/sections";
import { Reveal } from "@/components/motion";
import { StatsSection } from "@/components/marketing/stats";
import { HeroActions, PlatformSection, Roadmap } from "@/components/marketing/rich";

export const revalidate = 600;

export const metadata = {
  title: "About · Knotfy",
  description: "Knotfy gives every WhatsApp business a professional link, a page buyers trust, sales tracking, an AI assistant and ads run for them. Built by Jomiez in Enugu, Nigeria.",
};

const BELIEFS = [
  ["Professional from day one", "A small business deserves a link and a page as polished as a big brand's. First impressions sell."],
  ["Built for chat-first sellers", "Most small businesses sell in WhatsApp, not on websites. Knotfy is designed around how they actually work."],
  ["Honest numbers", "We only show what we can prove. Chats are counted automatically, and revenue is only what you've confirmed."],
  ["Your customers are yours", "Your customer book, your data, your number. If WhatsApp bans you, you keep every buyer."],
];

export default function AboutPage() {
  return (
    <>
      <PageHero eyebrow="About Knotfy" title="We help WhatsApp businesses look professional, sell more and grow." sub="Knotfy gives every seller one professional link for their whole business, and everything around it: a profile buyers trust, sales tracking, an AI assistant and ads we run for you.">
        <HeroActions secondary={{ href: "/product", label: "See the product" }} />
      </PageHero>

      <section className="mx-auto max-w-[760px] px-5 pb-24 sm:px-8">
        <Reveal className="space-y-6 text-[18px] leading-[1.7] text-ink-2">
          <p>Every day, millions of people run real businesses on WhatsApp. They post on Status, Instagram, TikTok and Facebook, and buyers love what they see. But when a buyer wants to order, there&apos;s often no easy way to reach the seller. No link at all, a phone number to copy and save, or a long wa.me link full of numbers that looks like spam, so nobody taps it.</p>
          <p className="text-[24px] font-semibold leading-snug tracking-[-0.025em] text-ink">That&apos;s where Knotfy started: a professional WhatsApp link for every business.</p>
          <p>One short link with your business name that opens your profile: your logo, photos, prices, delivery terms and all your socials, with WhatsApp one tap away. Put it anywhere you post. It makes a small seller look as serious as a big brand, and it turns people who were just scrolling into people who message you.</p>
          <p>Then sellers asked for more, so Knotfy grew into everything around the link. A business page buyers trust. Tracking that shows which post brought each chat and each sale. An AI assistant that logs payments, writes posts and chases old customers. Ads on Instagram and Facebook that we run for you. And protection, so a WhatsApp ban never costs you your customers.</p>
          <p className="text-[24px] font-semibold leading-snug tracking-[-0.025em] text-ink">Today Knotfy is the operating system for a WhatsApp business. <span className="text-money">And we&apos;re just getting started.</span></p>
        </Reveal>
      </section>

      <PlatformSection eyebrow="What Knotfy does today" title="One link. Everything your WhatsApp business needs." />
      <StatsSection />

      <section className="py-28">
        <div className="mx-auto max-w-[1080px] px-4 sm:px-8">
          <Reveal><h2 className="text-center text-[40px] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-[56px]">What we believe</h2></Reveal>
          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {BELIEFS.map(([t, b], i) => (
              <Reveal key={t} delay={i * 60} className="rounded-[24px] bg-[#f5f5f7] p-7">
                <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">{t}</h3>
                <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{b}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <Roadmap />

      <section className="mx-auto max-w-[760px] px-5 py-24 sm:px-8">
        <Reveal>
          <h2 className="text-[32px] font-semibold tracking-[-0.035em] text-ink sm:text-[40px]">Who we are</h2>
          <div className="mt-5 space-y-5 text-[17px] leading-[1.65] text-ink-2">
            <p>Knotfy is built by <b className="font-semibold text-ink">Jomiez</b>, a software and AI company in Enugu, Nigeria, founded by Ezinna. We build in Nigeria for sellers everywhere: the same chat-first way of selling is just as common in Ghana, Kenya, India, Brazil and beyond.</p>
            <p>We&apos;re independent and not affiliated with WhatsApp or Meta. Knotfy uses WhatsApp&apos;s standard click-to-chat links, so it works with the regular WhatsApp and WhatsApp Business apps.</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/contact" className="flex h-11 items-center rounded-full bg-ink px-5 text-[14.5px] font-semibold text-white transition hover:bg-black">Contact us</Link>
            <Link href="/blog" className="flex h-11 items-center rounded-full bg-white px-5 text-[14.5px] font-semibold text-ink shadow-[0_0_0_1px_rgba(0,0,0,.12)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.25)]">Read our blog</Link>
          </div>
        </Reveal>
      </section>
      <CTASection />
    </>
  );
}
