import Link from "next/link";
import { Eyebrow, Logo, Mark, btn } from "@/components/ui";
import { CountUp, Reveal } from "@/components/motion";
import { HeroPhone } from "@/components/landing/hero-phone";
import { HeroStage } from "@/components/landing/hero-stage";
import { DashPreview } from "@/components/landing/dash-preview";
import { ScrollScale, ScrollWords } from "@/components/landing/scroll-fx";
import { MagnifyLens } from "@/components/landing/magnify-lens";
import { AppOpenDemo, BanSwitchDemo, RefDemo, ReportDemo, TrustDemo } from "@/components/landing/bento";
import { QrDemo } from "@/components/landing/qr-demo";
import { AiShowcase } from "@/components/landing/ai-showcase";
import { highlightsFor, price, TIER_INFO, TIERS } from "@/lib/plans";
import { featureOn } from "@/lib/features";

export const HOST = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/^https?:\/\//, "");

export function Claim({ id }: { id?: string }) {
  return (
    <form action="/signup" className="flex w-full max-w-[520px] flex-col gap-2 rounded-[24px] bg-white p-2 shadow-[0_0_0_1px_rgba(0,0,0,.07),0_2px_4px_rgba(0,0,0,.04),0_20px_50px_-20px_rgba(0,0,0,.2)] transition focus-within:shadow-[0_0_0_2px_var(--brand),0_20px_50px_-20px_rgba(10,159,92,.35)] sm:flex-row sm:items-center sm:rounded-full sm:p-1.5 sm:pl-5">
      <label htmlFor={id} className="flex h-12 min-w-0 flex-1 items-center px-3 sm:px-0">
        <span className="shrink-0 text-[16px] text-muted">{HOST}/</span>
        <input id={id} name="claim" aria-label="Your link name" placeholder="yourname" autoComplete="off" maxLength={32}
          className="min-w-0 flex-1 bg-transparent text-[16px] font-medium text-ink outline-none placeholder:text-faint" />
      </label>
      <button className={btn("signal", "lg", "!h-12 w-full !px-6 sm:w-auto")}>Start free trial</button>
    </form>
  );
}

const SECTORS = ["Fashion", "Cakes & pastries", "Hair & wigs", "Skincare", "Gadgets", "Food vendors", "Real estate", "Furniture", "Perfumes", "Thrift", "Shoes", "Event planners"];

const plansFor = (postersLive: boolean) => TIERS.map((t) => ({
  name: TIER_INFO[t].name, price: price(t, "monthly").label, per: "/month",
  alt: `or ${price(t, "annually").label} a year (2 months free)`,
  desc: TIER_INFO[t].tagline, featured: t === "pro", features: highlightsFor(t, postersLive),
  cta: t === "pro" ? "Start 7-day free trial" : "Start free, pick later",
}));

export const FAQ: [string, string][] = [
  ["What is Knotfy?", "Knotfy is a platform for businesses in Nigeria that sell on WhatsApp. Sellers get a branded link (knotfy.com/yourname) that opens their profile, with their products, delivery terms, every social account and a one-tap WhatsApp button, a page buyers trust, and tracking that shows which Instagram, TikTok or Status post brought each chat and sale. It also includes an AI assistant that writes posts, replies and posters, a customer book, a weekly money report, and Instagram and Facebook ads run for the seller. Buyers can find trusted sellers by category and city on Knotfy Explore. Plans start at ₦3,000 a month, with a 7-day free trial."],
  ["Who is Knotfy for?", "Small businesses and solo sellers who take orders on WhatsApp: fashion and bags, beauty and skincare, hair, food and cakes, gadgets, home and furniture, shortlets, events, services and more."],
  ["Is this an official WhatsApp product?", "No. Knotfy is independent and not affiliated with WhatsApp or Meta. We use WhatsApp's standard click-to-chat links, so it works with the regular WhatsApp and WhatsApp Business apps. No API approval needed."],
  ["How do you know a chat became a sale?", "We don't guess. Each chat carries a ref code, and when a buyer pays you log it, usually by pasting their first message. Clicks are counted automatically. Revenue is only what you've confirmed."],
  ["Will the ref code look weird to buyers?", "It's a small tag like “(ref IG-K7Q2)” at the end of their message. Buyers send it without thinking. You can turn it off per link if you prefer."],
  ["What does the AI do with my chats and screenshots?", "Only what you paste or upload is sent to our AI provider to be read, and it isn't used to train AI models. We keep the result (amount, buyer, item), not the screenshot. Every AI answer is shown to you to check before anything is saved or sent."],
  ["What happens when my plan ends?", "You get a 3-day grace period with reminders. After that your links pause: buyers see a paused page instead of your WhatsApp. Nothing is deleted, and your link names stay reserved for 90 days, so renewing switches every link and printed QR code back on instantly."],
  ["What happens if my number gets banned?", "Flip the ban switch. Every link and QR code you've ever shared starts sending buyers to your backup number immediately, so nothing needs reprinting or re-posting."],
  ["What do you do with my data?", "We store which link was tapped, the rough device type and the referring site, plus the sales you log. No full IP addresses, and we never sell your data or your customers'."],
];

export function Tile({ className = "", kicker, title, body, children }: { className?: string; kicker: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className={`card-hover flex h-full flex-col overflow-hidden rounded-[32px] bg-[#f5f5f7] p-7 sm:p-9 ${className}`}>
      <p className="text-[17px] font-semibold tracking-[-0.015em] text-brand">{kicker}</p>
      <h3 className="mt-2 text-[27px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[32px]">{title}</h3>
      <p className="mt-3 max-w-md text-[17px] leading-[1.47] tracking-[-0.01em] text-muted">{body}</p>
      <div className="mt-auto pt-9">{children}</div>
    </div>
  );
}


export function Hero() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-b from-[#f7f7f9] via-white to-white pb-10 pt-36 sm:pt-44">
        <div className="wash live" aria-hidden>
          <span className="-left-[6%] top-[4%] h-[520px] w-[620px] bg-[#bdeed6]" />
          <span className="-right-[8%] top-[10%] h-[480px] w-[560px] bg-[#cfe3ff]" />
          <span className="left-[30%] top-[52%] h-[420px] w-[620px] bg-[#ffe1ec] opacity-60" />
        </div>
        <div className="relative mx-auto max-w-[1080px] px-5 text-center sm:px-8">
          <p className="rise inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13.5px] text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" /> For everyone who sells on WhatsApp
          </p>
          <div className="rise rise-2 mx-auto mt-7 max-w-4xl">
            <MagnifyLens>
              <h1 className="px-2 py-3 text-[50px] font-semibold leading-[1.0] tracking-[-0.052em] text-ink sm:text-[84px] lg:text-[104px]">
                Turn every post into a WhatsApp <span className="text-money">sale.</span>
              </h1>
            </MagnifyLens>
          </div>
          <p className="rise rise-3 mx-auto mt-5 max-w-[700px] text-[19px] leading-[1.42] tracking-[-0.012em] text-muted sm:text-[23px]">
            One tap and buyers see your products, your prices and proof you&apos;re real, then message you ready to pay. No more &ldquo;send me your catalogue&rdquo;, no more &ldquo;are you real?&rdquo;, and you finally know which post brought the money.
          </p>
          <div className="rise rise-4 mt-10 flex justify-center"><Claim id="claim-hero" /></div>
          <p className="rise rise-5 mt-5 text-[14px] text-muted">7-day free trial · Cancel any time · Works with regular WhatsApp</p>
        </div>
        <ScrollScale from={0.9} className="rise rise-5 relative mt-16 px-4"><HeroPhone /></ScrollScale>
      </section>
    </>
  );
}

export function Marquee() {
  return (
    <>
      <section className="border-y border-black/[.05] bg-white py-8">
        <p className="mb-5 text-center text-[13px] font-medium text-muted">Built for people who sell on WhatsApp</p>
        <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
          <div className="marquee flex shrink-0 gap-14 pr-14">
            {[...SECTORS, ...SECTORS].map((s, i) => <span key={i} className="whitespace-nowrap text-[24px] font-semibold tracking-[-0.03em] text-black/25">{s}</span>)}
          </div>
        </div>
      </section>
    </>
  );
}

export function Statement() {
  return (
    <>
      <section className="mx-auto max-w-[980px] px-5 py-32 sm:px-8 sm:py-44">
        <ScrollWords
          className="text-[34px] font-semibold leading-[1.12] tracking-[-0.042em] sm:text-[60px]"
          accent={["tap", "spam,", "paid."]}
          text="You post on Status, Instagram and TikTok every day. But buyers can't tap to chat with you, your wa.me link looks like spam, and you never know which post paid."
        />
      </section>
    </>
  );
}

export function DashboardSection() {
  return (
    <>
      <section className="relative bg-[#f5f5f7] pb-32 pt-28 sm:pt-36">
        <Reveal className="mx-auto max-w-5xl px-5 text-center">
          <Eyebrow>Your dashboard</Eyebrow>
          <h2 className="mt-3 text-[42px] font-semibold leading-[1.02] tracking-[-0.05em] sm:text-[68px] lg:text-[76px]">Know exactly which post paid off.</h2>
          <p className="mx-auto mt-6 max-w-[600px] text-[19px] leading-[1.45] tracking-[-0.012em] text-muted sm:text-[21px]">See what every place you post actually earned you and when your buyers message, so you post more of what sells. Built from sales you logged.</p>
        </Reveal>
        <ScrollScale className="mx-auto mt-16 max-w-[1080px] px-4 sm:px-8"><DashPreview /></ScrollScale>
      </section>
    </>
  );
}

export function FeaturesBento() {
  return (
    <>
      <section className="mx-auto max-w-[1180px] px-4 py-32 sm:px-8">
        <Reveal className="mx-auto max-w-5xl text-center">
          <Eyebrow>Why sellers switch</Eyebrow>
          <h2 className="mt-3 text-[42px] font-semibold leading-[1.02] tracking-[-0.05em] sm:text-[68px] lg:text-[76px]">A free link gets you chats. Knotfy gets you buyers.</h2>
        </Reveal>
        <div className="grid-cols-1 mt-16 grid gap-5 lg:grid-cols-6">
          <Reveal className="lg:col-span-4"><Tile kicker="Attribution" title="Know which post brought every buyer." body="Your link adds a tiny ref code to the buyer's first message. When they pay, paste it and log the amount. Five seconds, and you know which post earned it."><RefDemo /></Tile></Reveal>
          <Reveal delay={80} className="lg:col-span-2"><Tile kicker="Reliability" title="Buyers land in your chat, not a login page." body="Instagram and TikTok often strand buyers on a web login. Yours go straight into WhatsApp, ready to order."><AppOpenDemo /></Tile></Reveal>
          <Reveal className="lg:col-span-2"><Tile kicker="Ban insurance" title="Banned? Lose nothing." body="One tap moves every link, bio and printed QR to your backup number."><BanSwitchDemo /></Tile></Reveal>
          <Reveal delay={80} className="lg:col-span-2"><Tile kicker="Weekly report" title="Start every week knowing what to post." body="Every Monday: what sold, where it came from, and what to post more of."><ReportDemo /></Tile></Reveal>
          <Reveal delay={160} className="lg:col-span-2"><Tile kicker="Trust page" title="Buyers trust you before they ask." body="Your delivery and refund terms up front, plus facts Knotfy confirms about you."><TrustDemo /></Tile></Reveal>
        </div>
      </section>
    </>
  );
}

export function AgentSection({ bare = false }: { bare?: boolean } = {}) {
  return (
    <>
      <section className={`relative overflow-hidden bg-gradient-to-b from-white via-[#f7f5ff] to-[#f5f5f7] ${bare ? "pb-32 pt-4" : "py-32"}`}>
        {!bare && (
        <Reveal className="mx-auto max-w-5xl px-5 text-center">
          <p className="inline-flex items-center gap-2 text-[19px] font-semibold tracking-[-0.02em] sm:text-[21px]"><span className="bg-gradient-to-r from-[#0a9f5c] via-[#6a4dff] to-[#0a84ff] bg-clip-text text-transparent">Your Knotfy AI assistant</span></p>
          <h2 className="mt-3 text-[42px] font-semibold leading-[1.02] tracking-[-0.05em] sm:text-[68px] lg:text-[76px]">Get your evenings back.</h2>
          <p className="mx-auto mt-6 max-w-[640px] text-[19px] leading-[1.45] tracking-[-0.012em] text-muted sm:text-[21px]">Your assistant logs sales from payment screenshots, writes your posts and captions, drafts replies to buyers, finds old customers worth messaging, and every Monday tells you where the money came from. You just sell.</p>
        </Reveal>
        )}
        <Reveal className={`mx-auto max-w-[1180px] px-4 sm:px-8 ${bare ? "" : "mt-16"}`}><AiShowcase /></Reveal>
      </section>
    </>
  );
}

export function HowItWorks() {
  return (
    <>
      <section className="relative bg-[#f5f5f7] py-32">
        <Reveal className="mx-auto max-w-5xl px-5 text-center">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-3 text-[42px] font-semibold leading-[1.02] tracking-[-0.05em] sm:text-[68px] lg:text-[76px]">See which place brings your buyers.</h2>
          <p className="mx-auto mt-6 max-w-[600px] text-[19px] leading-[1.45] tracking-[-0.012em] text-muted sm:text-[21px]">Put /amaka/ig in your bio, /amaka/status on your Status and a QR on your flyers, and every chat tells you where that buyer found you.</p>
        </Reveal>
        <Reveal className="mt-16 px-3 sm:px-6"><HeroStage /></Reveal>
        <div className="grid-cols-1 mx-auto mt-20 grid max-w-[1080px] gap-5 px-4 sm:px-8 md:grid-cols-3">
          {[
            ["1", "Claim your link", `${HOST}/amaka opens your profile, with your socials and a one-tap WhatsApp button. Add a backup number while you're there.`],
            ["2", "Post a link everywhere", "Each place gets its own link and QR code. Buyers tap, WhatsApp opens, the chat arrives labelled."],
            ["3", "Log sales in seconds", "Buyer paid? Paste their first message and the amount. Revenue sorts itself by channel."],
          ].map(([n, t, b], i) => (
            <Reveal key={n} delay={i * 100} className="panel rounded-[28px] p-7">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-[15px] font-semibold text-white">{n}</span>
              <h3 className="mt-6 text-[21px] font-semibold tracking-[-0.02em]">{t}</h3>
              <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{b}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="mx-auto mt-5 max-w-[1080px] px-4 sm:px-8">
          <div className="panel flex flex-col items-center gap-7 rounded-[28px] p-7 sm:flex-row">
            <QrDemo />
            <div>
              <h3 className="text-[24px] font-semibold tracking-[-0.025em]">QR codes that never go stale.</h3>
              <p className="mt-2 max-w-lg text-[16px] leading-relaxed text-muted">Print it on flyers, packaging and receipts. Change your number any time and the code keeps working.</p>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

export async function PricingSection({ bare = false }: { bare?: boolean } = {}) {
  const PLANS = plansFor(await featureOn("posters"));
  return (
    <>
      <section className={`bg-[#f5f5f7] ${bare ? "pb-24 pt-14" : "py-32"}`}>
        <div className="mx-auto max-w-[1080px] px-4 sm:px-8">
          {!bare && (
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="mt-3 text-[42px] font-semibold leading-[1.02] tracking-[-0.05em] sm:text-[68px] lg:text-[76px]">Pays for itself with one extra sale.</h2>
            <p className="mt-5 text-[19px] text-muted">Every account starts with 7 days of Pro, free. Cancel any time before it ends and you pay nothing.</p>
          </Reveal>
          )}
          <div className={`grid-cols-1 grid items-stretch gap-5 lg:grid-cols-3 ${bare ? "" : "mt-16"}`}>
            {PLANS.map((p, i) => (
              <Reveal key={p.name} delay={i * 100}>
                <div className={`relative flex h-full flex-col rounded-[30px] bg-white p-8 ${p.featured ? "shadow-[0_0_0_2px_var(--brand),0_40px_80px_-40px_rgba(10,159,92,.45)]" : "panel"}`}>
                  {p.featured && <span className="absolute right-7 top-7 rounded-full bg-brand-soft px-3 py-1 text-[12px] font-semibold text-brand-ink">Most popular</span>}
                  <p className="text-[17px] font-semibold text-ink">{p.name}</p>
                  <p className="mt-6 flex items-baseline gap-1.5"><span className="text-[52px] font-semibold leading-none tracking-[-0.045em] tabular">{p.price}</span><span className="text-[16px] text-muted">{p.per}</span></p>
                  <p className="mt-2 h-5 text-[13.5px] text-brand">{p.alt}</p>
                  <p className="mt-4 text-[16px] text-muted">{p.desc}</p>
                  <ul className="mt-7 flex-1 space-y-3.5 border-t border-black/[.06] pt-7 text-[15px] text-ink-2">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-3"><svg className="mt-0.5 shrink-0 text-brand" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{f}</li>
                    ))}
                  </ul>
                  <Link href="/signup" className={btn(p.featured ? "signal" : "secondary", "lg", "mt-9 w-full")}>{p.cta}</Link>
                </div>
              </Reveal>
            ))}
          </div>
          <p className="mt-8 text-center text-[14px] text-muted">Pay by card, bank transfer or USSD through Paystack. Auto-renew, or pay once with no automatic charge.</p>
        </div>
      </section>
    </>
  );
}

export function FAQSection() {
  // The same questions as structured data, so Google and AI assistants quote Knotfy's own answer to "What is Knotfy?".
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, "\\u003c") }} />
      <section className="mx-auto max-w-[760px] px-5 py-32 sm:px-8">
        <Reveal><h2 className="text-center text-[40px] font-semibold tracking-[-0.04em] sm:text-[56px]">Questions.</h2></Reveal>
        <div className="mt-12 divide-y divide-black/[.07] border-y border-black/[.07]">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[18px] font-semibold tracking-[-0.015em] text-ink">
                {q}<span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/[.05] text-[18px] text-ink-2 transition duration-300 group-open:rotate-45">+</span>
              </summary>
              <p className="pb-6 pr-10 text-[16px] leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}

export function CTASection() {
  return (
    <>
      <section className="px-3 pb-4 sm:px-5">
        <div className="relative mx-auto max-w-[1180px] overflow-hidden rounded-[40px] bg-[#f5f5f7] px-6 py-28 text-center sm:py-36">
          <div className="wash" aria-hidden>
            <span className="left-[10%] top-[10%] h-[320px] w-[420px] bg-[#9be7c4]" />
            <span className="right-[8%] bottom-[0%] h-[300px] w-[380px] bg-[#a9d4ff]" />
          </div>
          <Reveal className="relative">
            <div className="mx-auto mb-8 w-fit"><Mark size={64} /></div>
            <h2 className="mx-auto max-w-3xl text-[44px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[72px]">Your next post could be your best seller.</h2>
            <p className="mt-5 text-[20px] text-muted">Your page is 2 minutes away. Free for 7 days.</p>
            <div className="mt-10 flex justify-center"><Claim id="claim-cta" /></div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

/** Top of an inner page: eyebrow, title, one line. Clears the fixed header. */
export function PageHero({ eyebrow, title, sub, children }: { eyebrow: string; title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#f7f7f9] to-white pb-16 pt-36 sm:pb-20 sm:pt-44">
      <div className="relative mx-auto max-w-[900px] px-5 text-center sm:px-8">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="rise mt-3 text-[44px] font-semibold leading-[1.02] tracking-[-0.05em] text-ink sm:text-[72px]">{title}</h1>
        {sub && <p className="rise rise-2 mx-auto mt-6 max-w-[640px] text-[18px] leading-[1.45] tracking-[-0.012em] text-muted sm:text-[21px]">{sub}</p>}
        {children}
      </div>
    </section>
  );
}

/** Three doors from the home page into the real pages. */
export function Explore() {
  const cards = [
    { href: "/product", k: "Product", t: "Links that show you where sales come from", b: "One link per place you post, a profile page buyers trust, ban protection and a weekly money report." },
    { href: "/agent", k: "AI assistant", t: "An assistant that does the busywork", b: "Logs sales from payment screenshots, writes posts and captions, and finds customers worth messaging." },
    { href: "/pricing", k: "Pricing", t: "Pays for itself with one extra sale", b: "Start free for 7 days. Plans from ₦3,000 a month. Cancel any time." },
  ];
  return (
    <section className="mx-auto max-w-[1180px] px-4 py-24 sm:px-8 sm:py-32">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {cards.map((c, i) => (
          <Reveal key={c.href} delay={i * 80}>
            <Link href={c.href} className="card-hover group flex h-full flex-col rounded-[28px] bg-[#f5f5f7] p-7 sm:p-8">
              <p className="text-[15px] font-semibold text-brand">{c.k}</p>
              <h3 className="mt-2 text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] text-ink">{c.t}</h3>
              <p className="mt-3 flex-1 text-[15.5px] leading-relaxed text-muted">{c.b}</p>
              <p className="mt-6 text-[14.5px] font-semibold text-ink">Learn more <span className="inline-block transition group-hover:translate-x-1">→</span></p>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function SiteFooter() {
  const cols: [string, [string, string][]][] = [
    ["Product", [["/product", "Product"], ["/agent", "AI assistant"], ["/ads", "Ads"], ["/pricing", "Pricing"], ["/explore", "Explore sellers"]]],
    ["Company", [["/about", "About"], ["/blog", "Blog"], ["/contact", "Contact"]]],
    ["Legal", [["/privacy", "Privacy"], ["/terms", "Terms"]]],
  ];
  return (
    <footer className="mx-auto max-w-[1080px] px-5 pb-12 pt-16 sm:px-8">
      <div className="grid grid-cols-2 gap-10 border-t border-black/[.07] pt-10 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <Logo />
          <p className="mt-3 max-w-[240px] text-[13.5px] leading-relaxed text-muted">The WhatsApp link, page, AI assistant and ads for people who sell online.</p>
        </div>
        {cols.map(([h, links]) => (
          <div key={h}>
            <p className="text-[13px] font-semibold text-ink">{h}</p>
            <ul className="mt-3 space-y-2.5 text-[14px]">
              {links.map(([href, l]) => <li key={href}><Link href={href} className="text-muted transition hover:text-ink">{l}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-10 text-[12.5px] text-faint">© {new Date().getFullYear()} Knotfy, a Jomiez product. Not affiliated with WhatsApp or Meta.</p>
      {/* The giant wordmark that closes every page (as on the launch page), fading into the background. */}
      <div aria-hidden className="pointer-events-none mt-8 select-none overflow-hidden">
        <div className="text-center font-semibold leading-[.8] tracking-[-0.075em]"
          style={{ fontSize: "clamp(96px, 24vw, 340px)", background: "linear-gradient(180deg, rgba(10,159,92,.22) 0%, rgba(10,159,92,.08) 55%, rgba(10,159,92,0) 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
          knotfy
        </div>
      </div>
    </footer>
  );
}
