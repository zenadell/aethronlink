import { CTASection, PageHero } from "@/components/marketing/sections";
import { AdsSection, FaqList, HeroActions, HeroNotes, SectionHead } from "@/components/marketing/rich";
import { Reveal } from "@/components/motion";
import { estimate, split } from "@/lib/boost";

export const metadata = {
  title: "Ads · Knotfy",
  description: "Knotfy Boost runs Instagram and Facebook ads for WhatsApp sellers from ₦5,000. AI writes the ad, we launch it, and every chat it brings is tracked to the sale.",
};

const WHY: [string, string][] = [
  ["Straight to your WhatsApp", "The ad's button opens a chat with you, not a profile buyers scroll past. That's where sales happen."],
  ["Written by AI, checked by you", "Upload a product photo. Your assistant writes the headline and caption in your voice. Change anything you like."],
  ["No ads account, no stress", "No Meta Business setup, no card on a foreign site, no settings to learn. Pay in naira and we do the rest."],
  ["Proof of what it made", "Every chat from the ad is tagged. Log the sales and see exactly how much each Boost brought back."],
];

const ADS_FAQ: [string, string][] = [
  ["Where do the ads run?", "On Instagram and Facebook, shown to people in the cities you choose."],
  ["How much does it cost?", "From ₦5,000, for 3, 7 or 14 days. A service fee (15%, or 10% on Business) covers writing, setup and running the ad. The rest is spent on the ad itself."],
  ["How fast does it go live?", "We review every Boost before it runs, usually within 24 hours, and email you when it's live."],
  ["What if my ad can't run?", "If we can't run a Boost, for example because the product isn't allowed, we refund it in full."],
  ["How many people will see it?", "We show an honest estimate before you pay, based on typical costs in Nigeria. It's an estimate, not a promise. What we do promise is that you'll see every chat it brings."],
  ["Which plan do I need?", "Boost works on every Knotfy plan. Business gets the lower 10% service fee."],
];

export default function AdsPage() {
  const budgets = [5000, 10000, 25000];
  return (
    <>
      <PageHero eyebrow="Ads" title={<>Ads that bring buyers <span className="bg-gradient-to-r from-[#e1306c] to-[#ff8a3d] bg-clip-text text-transparent">to your chat.</span></>} sub="Knotfy Boost runs your ads on Instagram and Facebook. AI writes them, we launch them, and every chat they bring lands in your WhatsApp, tracked to the sale.">
        <HeroActions />
        <HeroNotes items={["From ₦5,000", "No ads account needed", "Every chat tracked"]} />
      </PageHero>
      <AdsSection cta={false} />
      <section className="bg-[#f5f5f7] py-28 sm:py-36">
        <SectionHead eyebrow="Why Boost" title="Ads made for WhatsApp sellers." />
        <div className="mx-auto mt-16 grid max-w-[1080px] grid-cols-1 gap-4 px-4 sm:grid-cols-2 sm:px-8">
          {WHY.map(([t, b], i) => (
            <Reveal key={t} delay={(i % 2) * 70} className="rounded-[28px] bg-white p-8 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
              <h3 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">{t}</h3>
              <p className="mt-2 text-[16px] leading-relaxed text-muted">{b}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-[1080px] px-4 py-28 sm:px-8">
        <SectionHead eyebrow="What your budget buys" title="Clear numbers before you pay." sub="Estimates for a 7-day Boost, based on typical Instagram and Facebook costs in Nigeria." className="!px-0" />
        <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
          {budgets.map((b, i) => {
            const { adSpend } = split(b * 100);
            const e = estimate(adSpend);
            return (
              <Reveal key={b} delay={i * 80} className={`rounded-[28px] p-8 ${i === 1 ? "bg-[#06140c] text-white" : "bg-[#f5f5f7]"}`}>
                <p className={`text-[14px] ${i === 1 ? "text-white/60" : "text-muted"}`}>Budget</p>
                <p className="mt-1 text-[40px] font-semibold tracking-[-0.045em] tabular">₦{b.toLocaleString()}</p>
                <div className={`mt-6 space-y-3 border-t pt-6 ${i === 1 ? "border-white/10" : "border-black/[.06]"}`}>
                  <p className="flex justify-between gap-3 text-[15px]"><span className={i === 1 ? "text-white/60" : "text-muted"}>People reached</span><b className="font-semibold tabular">{e.reach[0].toLocaleString()}–{e.reach[1].toLocaleString()}</b></p>
                  <p className="flex justify-between gap-3 text-[15px]"><span className={i === 1 ? "text-white/60" : "text-muted"}>Taps to chat</span><b className="font-semibold tabular">{e.taps[0]}–{e.taps[1]}</b></p>
                  <p className="flex justify-between gap-3 text-[15px]"><span className={i === 1 ? "text-white/60" : "text-muted"}>Spent on the ad</span><b className="font-semibold tabular">₦{Math.round(adSpend / 100).toLocaleString()}</b></p>
                </div>
              </Reveal>
            );
          })}
        </div>
        <p className="mt-6 text-center text-[13px] text-faint">Estimates, not promises. Results depend on your product, photo and audience. Business plan fee is 10%.</p>
      </section>
      <FaqList title="Ads questions." items={ADS_FAQ} />
      <CTASection />
    </>
  );
}
