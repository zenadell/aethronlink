import Link from "next/link";
import { getUserId } from "@/lib/auth";
import { Eyebrow, Logo, Mark, btn } from "@/components/ui";
import { CountUp, Reveal, SpotlightTracker } from "@/components/motion";
import { HeroStage } from "@/components/landing/hero-stage";
import { AppOpenDemo, BanSwitchDemo, RefDemo, ReportDemo, TrustDemo } from "@/components/landing/bento";
import { QrDemo } from "@/components/landing/qr-demo";

const HOST = (process.env.NEXT_PUBLIC_APP_URL ?? "aethronlink.com").replace(/^https?:\/\//, "");

function Claim({ id }: { id?: string }) {
  return (
    <form action="/signup" className="group relative w-full max-w-[500px]">
      <div className="absolute -inset-px rounded-full bg-gradient-to-r from-signal/60 via-brand/40 to-violet/50 opacity-60 blur-[2px] transition group-focus-within:opacity-100" />
      <div className="relative flex items-center rounded-full bg-[#0a0f0d] p-1.5 pl-5">
        <span className="shrink-0 text-[15px] text-muted">{HOST}/</span>
        <input id={id} name="claim" aria-label="Your link name" placeholder="yourname" autoComplete="off" maxLength={32}
          className="min-w-0 flex-1 bg-transparent text-[15px] font-medium text-ink outline-none placeholder:text-faint" />
        <button className={btn("signal", "md", "!h-11 !px-5")}>Claim it free</button>
      </div>
    </form>
  );
}

function Aurora() {
  return (
    <div className="aurora" aria-hidden>
      <span className="left-[8%] top-[6%] h-[420px] w-[520px] bg-brand/50" />
      <span className="right-[6%] top-[0%] h-[380px] w-[460px] bg-violet/40 [animation-delay:-6s]" />
      <span className="left-[38%] top-[22%] h-[300px] w-[420px] bg-signal/25 [animation-delay:-12s]" />
    </div>
  );
}

const SECTORS = ["Fashion", "Cakes & pastries", "Hair & wigs", "Skincare", "Gadgets", "Food vendors", "Real estate", "Furniture", "Perfumes", "Thrift", "Shoes", "Event planners"];

const PLANS = [
  { name: "Free", price: "₦0", per: "forever", desc: "Everything you need to start.", cta: "Claim your link", features: ["1 link + 2 channels", "Ref codes on every chat", "Opens-the-app redirect", "QR codes (PNG + SVG)", "Ban switch + backup number", "Trust page (with our badge)"] },
  { name: "Seller", price: "₦4,500", per: "/month", alt: "or ₦1,500 a week · pay once or auto-renew", desc: "For people who sell every day.", cta: "Start free, upgrade anytime", featured: true, features: ["Up to 25 links, unlimited channels", "Every weekly insight", "Monday money report by email", "Trust page with your brand only", "Sales export (CSV)", "Yearly: ₦45,000 (2 months free)"] },
  { name: "Team", price: "Soon", per: "", desc: "When more than one person answers chats.", cta: "Join free meanwhile", features: ["Everything in Seller", "Round-robin across sales reps", "Revenue per rep", "Multiple brands"] },
];

const FAQ = [
  ["Is this an official WhatsApp product?", "No. AethronLink is independent and not affiliated with WhatsApp or Meta. We use WhatsApp's standard click-to-chat links, so it works with the regular WhatsApp and WhatsApp Business apps. No API approval needed."],
  ["How do you know a chat became a sale?", "We don't guess. Each chat carries a ref code, and when a buyer pays you log it, usually by pasting their first message. Clicks are counted automatically. Revenue is only what you've confirmed."],
  ["Will the ref code look weird to buyers?", "It's a small tag like “(ref IG-K7Q2)” at the end of their message. Buyers send it without thinking. You can turn it off per link if you prefer."],
  ["What happens if my number gets banned?", "Flip the ban switch. Every link and QR code you've ever shared starts sending buyers to your backup number immediately, so nothing needs reprinting or re-posting."],
  ["What do you do with my data?", "We store which link was tapped, the rough device type and the referring site, plus the sales you log. No full IP addresses, and we never sell your data or your customers'."],
];

function Tile({ className = "", eyebrow, title, body, children }: { className?: string; eyebrow: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className={`spotlight panel group relative flex flex-col overflow-hidden rounded-[26px] p-6 transition duration-500 hover:border-white/15 sm:p-7 ${className}`}>
      <p className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">{eyebrow}</p>
      <h3 className="font-display mt-3 text-[22px] font-semibold leading-[1.15] text-ink">{title}</h3>
      <p className="mt-2.5 max-w-md text-[14.5px] leading-relaxed text-muted">{body}</p>
      <div className="mt-auto pt-7">{children}</div>
    </div>
  );
}

export default async function Home() {
  const signedIn = !!(await getUserId());
  return (
    <div className="relative overflow-x-clip">
      <SpotlightTracker />

      {/* ── NAV ── */}
      <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="glass mx-auto flex h-14 max-w-6xl items-center justify-between rounded-full pl-4 pr-2">
          <Link href="/" aria-label="AethronLink home"><Logo /></Link>
          <nav className="hidden items-center gap-1 text-[14px] text-ink-2 md:flex">
            {[["#product", "Product"], ["#how", "How it works"], ["#pricing", "Pricing"], ["#faq", "FAQ"]].map(([h, l]) => (
              <a key={h} href={h} className="rounded-full px-3.5 py-2 transition hover:bg-white/[.06] hover:text-ink">{l}</a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            {signedIn ? (
              <Link href="/dashboard" className={btn("primary", "sm", "!h-10 !px-5")}>Dashboard →</Link>
            ) : (
              <>
                <Link href="/login" className="hidden px-3.5 text-[14px] text-ink-2 hover:text-ink sm:block">Sign in</Link>
                <Link href="/signup" className={btn("primary", "sm", "!h-10 !px-5")}>Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── HERO ── */}
      <section className="noise relative pb-20 pt-36 sm:pt-44">
        <div className="bg-grid absolute inset-0" />
        <Aurora />
        <div className="relative mx-auto max-w-6xl px-5 text-center sm:px-8">
          <Link href="/signup" className="rise group inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[.04] py-1 pl-1 pr-3.5 text-[13px] text-ink-2 backdrop-blur transition hover:border-white/20">
            <span className="rounded-full bg-signal text-canvas px-2 py-0.5 text-[11px] font-semibold text-canvas">NEW</span>
            Ban switch: keep every link alive if WhatsApp bans you
            <span className="text-muted transition group-hover:translate-x-0.5">→</span>
          </Link>
          <h1 className="rise rise-2 font-display mx-auto mt-8 max-w-5xl text-[44px] font-semibold leading-[.98] sm:text-[84px] lg:text-[104px]">
            <span className="text-gradient">Know which post</span><br />
            <span className="text-gradient">made you </span>
            <span className="font-serif-i text-money glow-text pr-2 text-[1.08em]">money.</span>
          </h1>
          <p className="rise rise-3 mx-auto mt-7 max-w-[600px] text-[17px] leading-relaxed text-ink-2 sm:text-[19px]">
            WhatsApp links that open the app, tag every chat with where it came from, and keep working even if your number gets banned.
          </p>
          <div className="rise rise-4 mt-10 flex justify-center"><Claim id="claim-hero" /></div>
          <p className="rise rise-5 mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[13px] text-muted">
            {["Free forever for one link", "No card needed", "Works with regular WhatsApp"].map((t) => (
              <span key={t} className="flex items-center gap-1.5"><span className="text-brand">✓</span>{t}</span>
            ))}
          </p>
        </div>
        <div id="product" className="rise rise-5 relative mt-16 px-3 sm:mt-20 sm:px-6"><HeroStage /></div>
      </section>

      {/* ── MARQUEE ── */}
      <section className="relative border-y border-line py-7">
        <p className="mb-5 text-center font-mono text-[11px] uppercase tracking-[.2em] text-muted">Built for people who sell on WhatsApp</p>
        <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
          <div className="marquee flex shrink-0 gap-12 pr-12">
            {[...SECTORS, ...SECTORS].map((s, i) => (
              <span key={i} className="font-serif-i flex items-center gap-12 whitespace-nowrap text-[28px] text-ink-2/80">{s}<span className="h-1.5 w-1.5 rounded-full bg-brand/60" /></span>
            ))}
          </div>
        </div>
      </section>

      {/* ── PROBLEM ── */}
      <section className="relative mx-auto max-w-5xl px-5 py-28 text-center sm:px-8 sm:py-36">
        <Reveal><Eyebrow>The problem</Eyebrow></Reveal>
        <Reveal delay={100}>
          <p className="font-display mt-7 text-[34px] font-semibold leading-[1.08] sm:text-[56px]">
            <span className="text-ink">Every chat starts with </span>
            <span className="font-serif-i text-signal">“Hi, how much?”</span>
            <span className="text-faint"> You post on Instagram, TikTok and your Status all week, and you have no idea which one is paying the bills.</span>
          </p>
        </Reveal>
      </section>

      {/* ── BENTO ── */}
      <section className="relative mx-auto max-w-6xl px-5 pb-28 sm:px-8">
        <Reveal className="max-w-2xl">
          <Eyebrow>Why sellers switch</Eyebrow>
          <h2 className="font-display mt-5 text-[38px] font-semibold leading-[1.02] sm:text-[58px]"><span className="text-gradient">A free link gets you chats.</span><br /><span className="font-serif-i text-ink-2">This gets you answers.</span></h2>
        </Reveal>
        <div className="mt-14 grid gap-4 lg:grid-cols-6">
          <Reveal className="lg:col-span-4"><Tile className="h-full" eyebrow="01 · Attribution" title="Every chat arrives tagged with where it came from." body="Your link drops a tiny ref code into the buyer's first message. When they pay, paste it and log the amount. Five seconds, and you know which post earned it."><RefDemo /></Tile></Reveal>
          <Reveal delay={80} className="lg:col-span-2"><Tile className="h-full" eyebrow="02 · Reliability" title="Actually opens WhatsApp." body="Instagram and TikTok's browsers often strand buyers on a web login page. We jump straight into the app."><AppOpenDemo /></Tile></Reveal>
          <Reveal className="lg:col-span-2"><Tile className="h-full" eyebrow="03 · Ban insurance" title="Banned? Lose nothing." body="One tap moves every link, bio and printed QR to your backup number."><BanSwitchDemo /></Tile></Reveal>
          <Reveal delay={80} className="lg:col-span-2"><Tile className="h-full" eyebrow="04 · Weekly report" title="Your money, by channel." body="Every Monday: what sold, where it came from, and what to post more of."><ReportDemo /></Tile></Reveal>
          <Reveal delay={160} className="lg:col-span-2"><Tile className="h-full" eyebrow="05 · Trust page" title="Buyers pay first." body="Delivery and refund terms, plus facts we confirm: same number, sales logged."><TrustDemo /></Tile></Reveal>
        </div>
      </section>

      {/* ── HOW ── */}
      <section id="how" className="relative border-y border-line bg-[#080c0b]">
        <div className="bg-dots absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,#000,transparent_70%)]" />
        <div className="relative mx-auto max-w-6xl px-5 py-28 sm:px-8">
          <Reveal className="text-center">
            <Eyebrow>How it works</Eyebrow>
            <h2 className="font-display mx-auto mt-5 max-w-3xl text-[38px] font-semibold leading-[1.02] sm:text-[58px]"><span className="text-gradient">Three steps.</span> <span className="font-serif-i text-ink-2">No API, no new app.</span></h2>
          </Reveal>
          <div className="relative mt-20 grid gap-10 md:grid-cols-3 md:gap-6">
            <div className="absolute left-[16%] right-[16%] top-[38px] hidden h-px bg-gradient-to-r from-transparent via-brand/50 to-transparent md:block" />
            {[
              ["1", "Claim your link", `${HOST}/amaka opens your WhatsApp with a ready message. Add a backup number while you're there.`],
              ["2", "One link per place you post", "/amaka/ig in your bio, /amaka/status on Status, a QR on your flyers. Each tags its own chats."],
              ["3", "Log sales in seconds", "Buyer paid? Paste their first message and the amount. Watch revenue sort itself by channel."],
            ].map(([n, t, b], i) => (
              <Reveal key={n} delay={i * 120} className="relative text-center">
                <div className="relative mx-auto grid h-[76px] w-[76px] place-items-center rounded-full border border-white/10 bg-canvas shadow-[0_0_50px_-12px_rgba(52,211,153,.6)]">
                  <span className="font-serif-i text-money text-[42px] leading-none">{n}</span>
                </div>
                <h3 className="font-display mt-7 text-[22px] font-semibold text-ink">{t}</h3>
                <p className="mx-auto mt-2.5 max-w-xs text-[15px] leading-relaxed text-muted">{b}</p>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-16 flex justify-center gap-6">
            <div className="panel flex items-center gap-5 rounded-3xl p-5">
              <QrDemo />
              <div className="max-w-[220px]">
                <p className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">Print it once</p>
                <p className="font-display mt-2 text-lg font-semibold text-ink">QR codes that never go stale.</p>
                <p className="mt-1.5 text-[13.5px] text-muted">Change your number any time. The code on your flyer keeps working.</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── STATS ── */}
      <section className="mx-auto max-w-6xl px-5 py-28 sm:px-8">
        <div className="grid gap-px overflow-hidden rounded-[28px] border border-line bg-line md:grid-cols-3">
          {[
            { v: 93, s: "%", l: "of Nigerian internet users are on WhatsApp", src: "DataReportal 2025" },
            { v: 56, s: "%", l: "of small businesses sell only through social media", src: "GSMA survey" },
            { v: 2, s: " min", l: "to claim your link and start tracking", src: "AethronLink" },
          ].map((x, i) => (
            <Reveal key={x.l} delay={i * 100} className="bg-canvas p-8 sm:p-10">
              <p className="font-display text-gradient text-[64px] font-semibold leading-none sm:text-[80px]"><CountUp value={x.v} suffix={x.s} /></p>
              <p className="mt-4 max-w-[260px] text-[15px] leading-relaxed text-ink-2">{x.l}</p>
              <p className="mt-3 font-mono text-[10.5px] uppercase tracking-[.14em] text-faint">{x.src}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── COMPARISON ── */}
      <section className="mx-auto max-w-4xl px-5 pb-28 sm:px-8">
        <Reveal className="mb-10 text-center"><h2 className="font-display text-[34px] font-semibold sm:text-[44px]"><span className="text-gradient">Not another link generator.</span></h2></Reveal>
        <Reveal>
          <div className="panel overflow-hidden rounded-[26px]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-[14.5px]">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="p-5" />
                    <th className="p-5 text-center font-medium text-muted">wa.me</th>
                    <th className="p-5 text-center font-medium text-muted">Generators</th>
                    <th className="relative p-5 text-center"><span className="absolute inset-x-2 inset-y-0 rounded-t-2xl bg-gradient-to-b from-brand/20 to-brand/[.04]" /><span className="relative font-semibold text-ink">AethronLink</span></th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Memorable link + QR", 0, 1],
                    ["Click counting", 0, 1],
                    ["Opens app from IG / TikTok", 0, 0],
                    ["Which post made money", 0, 0],
                    ["Ban switch to backup number", 0, 0],
                    ["Trust page for buyers", 0, 0],
                  ].map(([f, a, b]) => (
                    <tr key={f as string} className="border-b border-line last:border-0">
                      <td className="p-4 pl-5 text-ink-2">{f}</td>
                      <td className="p-4 text-center">{a ? <span className="text-ink-2">✓</span> : <span className="text-faint">—</span>}</td>
                      <td className="p-4 text-center">{b ? <span className="text-ink-2">✓</span> : <span className="text-faint">—</span>}</td>
                      <td className="relative p-4 text-center"><span className="absolute inset-x-2 inset-y-0 bg-brand/[.05]" /><span className="relative inline-grid h-6 w-6 place-items-center rounded-full bg-brand text-[12px] font-bold text-canvas shadow-[0_0_16px_rgba(52,211,153,.6)]">✓</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── PRICING ── */}
      <section id="pricing" className="relative border-t border-line">
        <div className="bg-grid absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-6xl px-5 py-28 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="font-display mt-5 text-[38px] font-semibold leading-[1.02] sm:text-[58px]"><span className="text-gradient">Pays for itself with</span><br /><span className="font-serif-i text-money">one extra sale.</span></h2>
            <p className="mt-5 text-ink-2">Your link never expires on any plan. You pay for answers, not for keeping your link alive.</p>
          </Reveal>
          <div className="mt-16 grid items-stretch gap-5 lg:grid-cols-3">
            {PLANS.map((p, i) => (
              <Reveal key={p.name} delay={i * 100}>
                <div className={`spotlight relative flex h-full flex-col rounded-[28px] p-7 sm:p-8 ${p.featured ? "ring-gradient bg-gradient-to-b from-[#11201a] to-[#0a100e] shadow-[0_40px_100px_-40px_rgba(52,211,153,.55)]" : "panel"}`}>
                  {p.featured && <span className="absolute right-6 top-6 rounded-full bg-signal text-canvas px-2.5 py-1 text-[11px] font-semibold text-canvas">Most popular</span>}
                  <p className="font-mono text-[12px] uppercase tracking-[.16em] text-muted">{p.name}</p>
                  <p className="mt-5 flex items-baseline gap-1.5"><span className="font-display text-[52px] font-semibold leading-none tabular text-ink">{p.price}</span><span className="text-muted">{p.per}</span></p>
                  <p className={`mt-2 h-5 text-[13px] ${p.featured ? "text-signal" : "text-muted"}`}>{p.alt}</p>
                  <p className="mt-4 text-[15px] text-ink-2">{p.desc}</p>
                  <div className="my-6 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                  <ul className="flex-1 space-y-3 text-[14.5px] text-ink-2">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-3"><span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] ${p.featured ? "bg-brand text-canvas" : "bg-white/[.08] text-ink-2"}`}>✓</span>{f}</li>
                    ))}
                  </ul>
                  <Link href="/signup" className={btn(p.featured ? "signal" : "secondary", "lg", "mt-9 w-full")}>{p.cta}</Link>
                </div>
              </Reveal>
            ))}
          </div>
          <p className="mt-8 text-center text-[13px] text-muted">Pay by card, bank transfer or USSD through Paystack. Choose auto-renew or pay once with no automatic charge.</p>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="mx-auto max-w-3xl px-5 py-28 sm:px-8">
        <Reveal className="text-center"><Eyebrow>FAQ</Eyebrow><h2 className="font-display mt-5 text-[38px] font-semibold sm:text-[48px]"><span className="text-gradient">Questions, answered.</span></h2></Reveal>
        <div className="mt-12 space-y-3">
          {FAQ.map(([q, a], i) => (
            <Reveal key={q} delay={i * 60}>
              <details className="panel group rounded-2xl px-5 py-1 open:border-white/15">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] font-medium text-ink">
                  {q}<span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-muted transition duration-300 group-open:rotate-45 group-open:border-brand/40 group-open:text-brand">+</span>
                </summary>
                <p className="pb-5 pr-10 leading-relaxed text-muted">{a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="px-3 pb-6 sm:px-5">
        <div className="noise relative mx-auto max-w-[1240px] overflow-hidden rounded-[36px] border border-white/10 px-6 py-24 text-center sm:py-32">
          <Aurora />
          <div className="bg-grid absolute inset-0" />
          <Reveal className="relative">
            <div className="mx-auto mb-8 w-fit"><Mark size={56} /></div>
            <h2 className="font-display mx-auto max-w-3xl text-[40px] font-semibold leading-[1] sm:text-[72px]"><span className="text-gradient">Your next post could be your best seller.</span> <span className="font-serif-i text-money glow-text">Find out.</span></h2>
            <div className="mt-11 flex justify-center"><Claim id="claim-cta" /></div>
          </Reveal>
        </div>
      </section>

      <footer className="relative mx-auto max-w-6xl overflow-hidden px-5 pb-10 pt-16 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 text-[13px] text-muted">
          <Logo />
          <p>© {new Date().getFullYear()} AethronLink. Not affiliated with WhatsApp or Meta.</p>
          <div className="flex gap-5"><a href="#pricing" className="hover:text-ink">Pricing</a><Link href="/login" className="hover:text-ink">Sign in</Link></div>
        </div>
        <p aria-hidden className="font-display pointer-events-none mt-14 select-none text-center text-[17vw] font-semibold leading-[.8] text-transparent [-webkit-text-stroke:1px_rgba(255,255,255,.07)] lg:text-[200px]">AethronLink</p>
      </footer>
    </div>
  );
}
