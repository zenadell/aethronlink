import Link from "next/link";
import { getUserId } from "@/lib/auth";
import { Logo, btn } from "@/components/ui";
import { IconArrow, IconShield } from "@/components/icons";

const HOST = (process.env.NEXT_PUBLIC_APP_URL ?? "aethronlink.com").replace(/^https?:\/\//, "");

function Claim({ dark = false }: { dark?: boolean }) {
  return (
    <form action="/signup" className={`flex w-full max-w-[460px] items-center rounded-full p-1.5 pl-5 ring-1 transition focus-within:ring-2 ${dark ? "bg-white/[.06] ring-white/15 focus-within:ring-signal" : "bg-surface ring-line focus-within:ring-ink"}`}>
      <span className={`shrink-0 text-[15px] ${dark ? "text-white/50" : "text-muted"}`}>{HOST}/</span>
      <input name="claim" aria-label="Your link name" placeholder="yourname" autoComplete="off" maxLength={32}
        className={`min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none ${dark ? "text-white placeholder:text-white/30" : "text-ink placeholder:text-muted/60"}`} />
      <button className={btn(dark ? "signal" : "primary", "md", "!h-11")}>Claim it free</button>
    </form>
  );
}

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[460px] lg:mx-0">
      {/* chat bubble */}
      <div className="rise rise-2 relative z-10 ml-auto w-[82%] rounded-2xl border border-white/10 bg-[#1f2c27] p-4 shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-[#e9d5b7] text-[13px] font-semibold text-ink">T</div>
          <div><p className="text-[13px] font-medium text-white">Tolu A.</p><p className="text-[11px] text-white/45">new chat · 2:14 PM</p></div>
        </div>
        <div className="mt-3 ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-[#2f4a3f] px-3.5 py-2.5 text-[13.5px] leading-snug text-white">
          Hi! Is the brown tote still available? I want 2
          <span className="mt-1.5 block font-mono text-[11.5px] text-signal">(ref IG-K7Q2)</span>
        </div>
      </div>
      {/* connector */}
      <div className="relative z-0 ml-[18%] h-8 w-px bg-gradient-to-b from-white/30 to-white/5" />
      {/* report card */}
      <div className="rise rise-3 relative z-10 w-[88%] rounded-2xl border border-white/10 bg-white p-4 text-ink shadow-2xl">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-medium text-muted">This week · revenue by channel</p>
          <span className="rounded-full bg-signal px-2 py-0.5 text-[11px] font-semibold">+₦25,000</span>
        </div>
        {[
          ["Instagram bio", "IG", 186500, 100],
          ["WhatsApp Status", "ST", 94000, 50],
          ["TikTok video", "TT", 22000, 12],
        ].map(([n, p, v, w], i) => (
          <div key={n as string} className="mt-3">
            <div className="flex items-baseline justify-between text-[13px]">
              <span className="flex items-center gap-2"><code className="rounded bg-sunken px-1 font-mono text-[10.5px] text-muted">{p}</code>{n}</span>
              <span className="font-semibold tabular">₦{(v as number).toLocaleString()}</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-sunken"><div className={`h-full rounded-full ${i === 0 ? "bg-brand" : "bg-ink/25"}`} style={{ width: `${w}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

const PILLARS = [
  {
    tag: "Attribution",
    title: "Every chat arrives tagged with where it came from.",
    body: "Your link drops a tiny ref code into the buyer's first message. When they pay, paste the message and log the amount. Five seconds, and you know which post earned it.",
    visual: (
      <div className="space-y-2 font-mono text-[12.5px]">
        {[["IG-K7Q2", "Instagram bio", "₦25,000"], ["ST-M4XP", "WhatsApp Status", "₦12,500"], ["TT-9HDA", "TikTok", "chat"]].map(([r, c, v]) => (
          <div key={r} className="flex items-center justify-between rounded-xl bg-white px-3 py-2.5 ring-1 ring-line">
            <span className="font-medium">{r}</span><span className="font-sans text-muted">{c}</span><span className={`font-sans font-semibold ${v === "chat" ? "text-muted" : "text-brand"}`}>{v}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    tag: "Reliability",
    title: "Links that actually open WhatsApp from Instagram & TikTok.",
    body: "In-app browsers often strand buyers on a WhatsApp Web login page, and you lose the sale without ever knowing. We detect the app they're in and jump straight into WhatsApp.",
    visual: (
      <div className="grid grid-cols-2 gap-2 text-[12.5px]">
        <div className="rounded-xl bg-white p-3 ring-1 ring-line"><p className="text-muted">Plain wa.me link</p><p className="mt-2 font-medium text-danger">Opens web login →</p><p className="text-muted">buyer gives up</p></div>
        <div className="rounded-xl bg-ink p-3 text-white"><p className="text-white/50">AethronLink</p><p className="mt-2 font-medium text-signal">Opens the app ✓</p><p className="text-white/50">chat starts</p></div>
      </div>
    ),
  },
  {
    tag: "Ban insurance",
    title: "If WhatsApp bans your number, you lose nothing.",
    body: "Bans come without warning and appeals can take days. Add a backup number now. One tap moves every link, bio and printed QR code over, and buyers never notice.",
    visual: (
      <div className="flex items-center justify-between rounded-xl bg-white p-3.5 ring-1 ring-line">
        <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-warn-soft text-warn"><IconShield /></div><div className="text-[13px]"><p className="font-medium">Ban switch</p><p className="text-muted">→ backup +234 902…</p></div></div>
        <div className="relative h-6 w-11 rounded-full bg-brand"><div className="absolute right-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow" /></div>
      </div>
    ),
  },
];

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

export default async function Home() {
  const signedIn = !!(await getUserId());
  return (
    <div className="overflow-x-clip">
      {/* NAV + HERO */}
      <div className="relative bg-ink text-white">
        <div className="grain absolute inset-0" />
        <div className="pointer-events-none absolute -top-40 right-[-10%] h-[520px] w-[520px] rounded-full bg-signal/10 blur-[120px]" />
        <header className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Logo dark />
          <nav className="hidden items-center gap-7 text-sm text-white/65 md:flex">
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#pricing" className="hover:text-white">Pricing</a>
          </nav>
          <div className="flex items-center gap-2">
            {signedIn ? (
              <Link href="/dashboard" className={btn("signal", "sm")}>Dashboard</Link>
            ) : (
              <>
                <Link href="/login" className="px-3 text-sm text-white/70 hover:text-white">Sign in</Link>
                <Link href="/signup" className={btn("signal", "sm", "hidden sm:inline-flex")}>Get started</Link>
              </>
            )}
          </div>
        </header>

        <section className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-24 pt-14 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pb-32 lg:pt-20">
          <div>
            <p className="rise inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[.04] px-3 py-1 text-[12.5px] text-white/70">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-signal" /> For people who sell on WhatsApp
            </p>
            <h1 className="rise rise-2 font-display mt-6 text-[44px] font-semibold leading-[1.02] sm:text-[60px] lg:text-[68px]">
              Know which post<br />made you <span className="relative whitespace-nowrap text-signal">money.</span>
            </h1>
            <p className="rise rise-3 mt-6 max-w-[520px] text-[17px] leading-relaxed text-white/65">
              WhatsApp links that open the app, tag every chat with where it came from, and keep working even if your number gets banned.
            </p>
            <div className="rise rise-4 mt-9"><Claim dark /></div>
            <p className="rise rise-4 mt-4 text-[13px] text-white/40">Free forever for one link · No card · Works with regular WhatsApp</p>
          </div>
          <HeroVisual />
        </section>
      </div>

      {/* PROBLEM */}
      <section className="mx-auto max-w-4xl px-5 py-24 text-center sm:px-8">
        <p className="text-[13px] font-medium uppercase tracking-[.14em] text-muted">The problem</p>
        <p className="font-display mt-5 text-[28px] font-semibold leading-tight text-ink sm:text-[40px]">
          Every chat starts with <span className="rounded-lg bg-sunken px-2">“Hi, how much?”</span>{" "}
          <span className="text-muted">You post on Instagram, TikTok and your Status all week, and you have no idea which one is paying the bills.</span>
        </p>
      </section>

      {/* HOW */}
      <section id="how" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <div className="max-w-xl">
            <p className="text-[13px] font-medium uppercase tracking-[.14em] text-brand">How it works</p>
            <h2 className="font-display mt-3 text-[34px] font-semibold leading-tight sm:text-[44px]">Three steps. No API, no new app.</h2>
          </div>
          <div className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-line bg-line md:grid-cols-3">
            {[
              ["01", "Claim your link", `${HOST}/amaka goes to your WhatsApp with a ready-made message. Add a backup number while you're there.`],
              ["02", "One link per place you post", "/amaka/ig in your bio, /amaka/status on your Status, a QR code on your flyers. Each one tags its chats."],
              ["03", "Log sales in seconds", "Buyer paid? Paste their first message and the amount. Your dashboard shows revenue per channel."],
            ].map(([n, t, b]) => (
              <div key={n} className="bg-surface p-7 sm:p-8">
                <p className="font-mono text-[13px] text-muted">{n}</p>
                <h3 className="font-display mt-8 text-xl font-semibold">{t}</h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-muted">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PILLARS */}
      <section id="features" className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-[13px] font-medium uppercase tracking-[.14em] text-brand">Why sellers switch</p>
          <h2 className="font-display mt-3 text-[34px] font-semibold leading-tight sm:text-[44px]">A free link gets you chats. This gets you answers.</h2>
        </div>
        <div className="mt-14 grid gap-5 lg:grid-cols-3">
          {PILLARS.map((p) => (
            <div key={p.tag} className="flex flex-col rounded-3xl border border-line bg-canvas p-6 sm:p-7">
              <p className="text-[12px] font-medium uppercase tracking-[.12em] text-muted">{p.tag}</p>
              <h3 className="font-display mt-3 text-[21px] font-semibold leading-snug">{p.title}</h3>
              <p className="mt-3 flex-1 text-[15px] leading-relaxed text-muted">{p.body}</p>
              <div className="mt-7 rounded-2xl bg-sunken p-3">{p.visual}</div>
            </div>
          ))}
        </div>
      </section>

      {/* COMPARISON */}
      <section className="mx-auto max-w-4xl px-5 pb-24 sm:px-8">
        <div className="overflow-hidden rounded-3xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-[14.5px]">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="p-5 font-medium text-muted"></th>
                  <th className="p-5 text-center font-medium text-muted">wa.me</th>
                  <th className="p-5 text-center font-medium text-muted">Link generators</th>
                  <th className="bg-ink p-5 text-center font-semibold text-signal">AethronLink</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[
                  ["Memorable link + QR", "—", "✓", "✓"],
                  ["Count clicks", "—", "✓", "✓"],
                  ["Opens app from IG / TikTok", "—", "—", "✓"],
                  ["Which post made money", "—", "—", "✓"],
                  ["Ban switch to backup number", "—", "—", "✓"],
                ].map(([f, ...v]) => (
                  <tr key={f}>
                    <td className="p-4 pl-5">{f}</td>
                    {v.map((x, i) => (
                      <td key={i} className={`p-4 text-center ${i === 2 ? "bg-ink/[.03] font-semibold text-brand" : x === "✓" ? "text-ink-2" : "text-line-strong"}`}>{x}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="border-t border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[13px] font-medium uppercase tracking-[.14em] text-brand">Pricing</p>
            <h2 className="font-display mt-3 text-[34px] font-semibold leading-tight sm:text-[44px]">Pays for itself with one extra sale.</h2>
            <p className="mt-4 text-muted">Your link never expires on any plan. You pay for answers, not for keeping your link alive.</p>
          </div>
          <div className="mt-14 grid gap-5 lg:grid-cols-3">
            {PLANS.map((p) => (
              <div key={p.name} className={`relative flex flex-col rounded-3xl p-7 ${p.featured ? "bg-ink text-white shadow-[0_30px_60px_-30px_rgba(11,17,14,.6)]" : "border border-line bg-canvas"}`}>
                {p.featured && <span className="absolute right-6 top-6 rounded-full bg-signal px-2.5 py-0.5 text-[11.5px] font-semibold text-ink">Most popular</span>}
                <p className={`font-medium ${p.featured ? "text-white/70" : "text-muted"}`}>{p.name}</p>
                <p className="mt-4 flex items-baseline gap-1"><span className="font-display text-[42px] font-semibold tabular">{p.price}</span><span className={p.featured ? "text-white/50" : "text-muted"}>{p.per}</span></p>
                <p className={`h-5 text-[13px] ${p.featured ? "text-signal" : "text-muted"}`}>{p.alt}</p>
                <p className={`mt-3 text-[15px] ${p.featured ? "text-white/70" : "text-muted"}`}>{p.desc}</p>
                <ul className="mt-6 flex-1 space-y-2.5 text-[14.5px]">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2.5"><span className={p.featured ? "text-signal" : "text-brand"}>✓</span>{f}</li>
                  ))}
                </ul>
                <Link href="/signup" className={btn(p.featured ? "signal" : "secondary", "lg", "mt-8 w-full")}>{p.cta}</Link>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-[13px] text-muted">Pay by card, bank transfer or USSD through Paystack. Choose auto-renew or pay once with no automatic charge. Downgrading never breaks a link you&apos;ve shared.</p>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-5 py-24 sm:px-8">
        <h2 className="font-display text-center text-[34px] font-semibold sm:text-[40px]">Questions</h2>
        <div className="mt-10 divide-y divide-line border-y border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16.5px] font-medium">
                {q}<span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sunken text-muted transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 pr-10 leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 pb-10 sm:px-8">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-ink px-6 py-16 text-center text-white sm:px-12 sm:py-20">
          <div className="grain absolute inset-0" />
          <div className="relative">
            <h2 className="font-display mx-auto max-w-2xl text-[34px] font-semibold leading-tight sm:text-[48px]">Your next post could be your best seller. <span className="text-signal">Find out.</span></h2>
            <div className="mt-9 flex justify-center"><Claim dark /></div>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-10 text-[13px] text-muted sm:px-8">
        <Logo />
        <p>© {new Date().getFullYear()} AethronLink. Not affiliated with WhatsApp or Meta.</p>
        <Link href="/login" className="inline-flex items-center gap-1 hover:text-ink">Sign in <IconArrow className="h-3.5 w-3.5" /></Link>
      </footer>
    </div>
  );
}
