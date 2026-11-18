import Link from "next/link";
import { CTASection, PageHero } from "@/components/marketing/sections";
import { Reveal } from "@/components/motion";
import { StatsSection } from "@/components/marketing/stats";
import { HeroActions, Roadmap } from "@/components/marketing/rich";

export const revalidate = 600;

export const metadata = {
  title: "About · Knotfy",
  description: "Knotfy helps people who sell on WhatsApp see which posts bring the money. Built by Jomiez in Enugu, Nigeria.",
};

const BELIEFS = [
  ["Honest numbers", "We only show what we can prove. Chats are counted automatically, and revenue is only what you've confirmed."],
  ["Built for chat-first sellers", "Most small businesses sell in WhatsApp, not on websites. Knotfy is designed around how they actually work."],
  ["Your customers are yours", "Your customer book, your data, your number. If WhatsApp bans you, you keep every buyer."],
  ["Simple beats clever", "Two minutes to set up, nothing to install, and it works with the WhatsApp you already use."],
];

export default function AboutPage() {
  return (
    <>
      <PageHero eyebrow="About Knotfy" title="We help people who sell on WhatsApp see what's working." sub="Knotfy turns the busiest shop in the world, your WhatsApp, into a business you can measure and grow.">
        <HeroActions secondary={{ href: "/product", label: "See the product" }} />
      </PageHero>

      <section className="mx-auto max-w-[720px] px-5 pb-20 sm:px-8">
        <Reveal className="space-y-5 text-[18px] leading-[1.65] text-ink-2">
          <p>Every day, millions of people run real businesses through WhatsApp. They post on Instagram, TikTok, Facebook and their Status. Buyers message, money comes in, and nobody can say which post actually made the sale.</p>
          <p>So sellers keep guessing. They pay for ads that might not work, post in places that bring nothing, and miss the one channel that quietly pays the bills.</p>
          <p className="text-[22px] font-semibold leading-snug tracking-[-0.02em] text-ink">Knotfy gives every seller a simple answer: this post, on this platform, brought this money.</p>
          <p>It starts with one link for your business that opens WhatsApp. Each place you post gets its own version, so every chat arrives labelled with where the buyer found you. Log a sale in seconds, and your dashboard shows what each platform is really worth. Around that, we added what sellers kept asking for: a profile page buyers trust, protection if your number is banned, and an AI agent that handles the busywork.</p>
        </Reveal>
      </section>

      <StatsSection />

      <section className="bg-[#f5f5f7] py-24">
        <div className="mx-auto max-w-[1080px] px-4 sm:px-8">
          <Reveal><h2 className="text-center text-[40px] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-[56px]">What we believe</h2></Reveal>
          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {BELIEFS.map(([t, b], i) => (
              <Reveal key={t} delay={i * 60} className="rounded-[24px] bg-white p-7 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
                <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">{t}</h3>
                <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{b}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <Roadmap />

      <section className="mx-auto max-w-[720px] px-5 py-24 sm:px-8">
        <Reveal>
          <h2 className="text-[32px] font-semibold tracking-[-0.035em] text-ink sm:text-[40px]">Who we are</h2>
          <div className="mt-5 space-y-5 text-[17px] leading-[1.65] text-ink-2">
            <p>Knotfy is built by <b className="font-semibold text-ink">Jomiez</b>, a software and AI company in Enugu, Nigeria, founded by Ezinna. We build in Nigeria for sellers everywhere: the same chat-first way of selling is just as common in Ghana, Kenya, India, Brazil and beyond.</p>
            <p>We&apos;re independent and not affiliated with WhatsApp or Meta. Knotfy uses WhatsApp&apos;s standard click-to-chat links, so it works with the regular WhatsApp and WhatsApp Business apps.</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="mailto:hello@jomiez.com" className="flex h-11 items-center rounded-full bg-ink px-5 text-[14.5px] font-semibold text-white transition hover:bg-black">Email us</a>
            <Link href="/blog" className="flex h-11 items-center rounded-full bg-white px-5 text-[14.5px] font-semibold text-ink shadow-[0_0_0_1px_rgba(0,0,0,.12)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.25)]">Read our blog</Link>
          </div>
        </Reveal>
      </section>
      <CTASection />
    </>
  );
}
