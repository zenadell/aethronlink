import { Fragment } from "react";
import Link from "next/link";
import { Eyebrow, btn } from "@/components/ui";
import { Reveal } from "@/components/motion";
import { ChannelIcon } from "@/components/channel-icon";
import { AppOpenDemo, BanSwitchDemo, RefDemo, ReportDemo, TrustDemo } from "@/components/landing/bento";
import { QrDemo } from "@/components/landing/qr-demo";
import { LIMITS, price, TIER_INFO, TIERS } from "@/lib/plans";

/* ───────────────────────── shared bits ───────────────────────── */

export function SectionHead({ eyebrow, title, sub, className = "" }: { eyebrow?: string; title: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <Reveal className={`mx-auto max-w-4xl px-5 text-center ${className}`}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-3 text-[40px] font-semibold leading-[1.03] tracking-[-0.05em] text-ink sm:text-[60px] lg:text-[68px]">{title}</h2>
      {sub && <p className="mx-auto mt-6 max-w-[640px] text-[18px] leading-[1.5] tracking-[-0.012em] text-muted sm:text-[20px]">{sub}</p>}
    </Reveal>
  );
}

const Check = ({ className = "text-brand" }: { className?: string }) => (
  <svg className={`mt-[3px] shrink-0 ${className}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
const Cross = () => (
  <svg className="mt-[3px] shrink-0 text-[#d4453a]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M7 7l10 10M17 7 7 17" /></svg>
);

/** Two calls to action under a page hero. */
export function HeroActions({ secondary = { href: "/pricing", label: "See pricing" } }: { secondary?: { href: string; label: string } }) {
  return (
    <div className="rise rise-3 mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
      <Link href="/signup" className={btn("signal", "lg", "!h-12 w-full !px-7 sm:w-auto")}>Start 7-day free trial</Link>
      <Link href={secondary.href} className={btn("secondary", "lg", "!h-12 w-full !px-7 sm:w-auto")}>{secondary.label}</Link>
    </div>
  );
}

export function HeroNotes({ items = ["7 days of Pro free", "Set up in 2 minutes", "Cancel any time"] }: { items?: string[] }) {
  return (
    <ul className="rise rise-4 mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14px] text-muted">
      {items.map((x) => <li key={x} className="flex items-center gap-1.5"><Check className="text-brand !mt-0" />{x}</li>)}
    </ul>
  );
}

/* ───────────────────────── pain points ───────────────────────── */

const PAINS = [
  ["“Send me your number, I'll message you.”", "When buyers can't tap once to chat, most never message at all. And a long wa.me link looks like spam."],
  ["“I boosted a post for ₦20,000. Did it even work?”", "Without tracking, you can't tell an ad that paid for itself from one that burned your money."],
  ["“Please, where did you see us?”", "Buyers forget. You forget to ask. The answer never makes it to your notebook."],
  ["“My number was banned. Every flyer is useless now.”", "One ban, and every bio, post and printed QR code leads to a dead number."],
  ["“How do I know you're not a scam?”", "Buyers who can't check you out leave the chat without paying. Trust is the sale."],
  ["“I don't have time to write posts and chase customers.”", "Selling, packing, delivering, replying. The marketing is what gets dropped, and so do the sales."],
];

export function PainPoints() {
  return (
    <section className="mx-auto max-w-[1180px] px-4 py-28 sm:px-8 sm:py-36">
      <SectionHead eyebrow="Sound familiar?" title="Selling on WhatsApp is hard work. Guessing makes it harder." />
      <div className="mt-16 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {PAINS.map(([q, a], i) => (
          <Reveal key={q} delay={i * 70} className="card-hover rounded-[28px] bg-[#f5f5f7] p-7 sm:p-9">
            <div className="w-fit max-w-full rounded-[20px] rounded-bl-[6px] bg-white px-4 py-3 text-[17px] font-medium leading-snug text-ink shadow-[0_6px_20px_-12px_rgba(0,0,0,.25)] sm:text-[19px]">{q}</div>
            <p className="mt-5 text-[16px] leading-relaxed text-muted">{a}</p>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-10 text-center">
        <p className="text-[22px] font-semibold tracking-[-0.025em] text-ink sm:text-[26px]">Knotfy fixes all six. <span className="text-money">Set up in about two minutes.</span></p>
      </Reveal>
    </section>
  );
}

/* ───────────────────────── before / after ───────────────────────── */

const BEFORE = ["No link, or a long wa.me link nobody taps", "Same link everywhere, no idea which post works", "Ads that bring likes, not buyers", "Sales scattered across 40 chats and a notebook", "Ad money spent on hope", "A ban wipes out every link and flyer", "Buyers ask “are you legit?” and leave"];
const AFTER = ["One branded link to your profile, socials and WhatsApp", "A link for every place you post, every chat labelled", "Ads we run for you, every chat they bring tracked", "Every sale logged in seconds, revenue sorted by channel", "Proof of which post and platform paid", "One tap moves everything to your backup number", "A profile page with photos, socials and facts buyers trust"];

export function BeforeAfter() {
  return (
    <section className="bg-[#f5f5f7] py-28 sm:py-36">
      <SectionHead eyebrow="The difference" title="Same WhatsApp. Completely different business." />
      <div className="mx-auto mt-16 grid max-w-[1080px] grid-cols-1 gap-4 px-4 sm:px-8 md:grid-cols-2">
        <Reveal className="rounded-[30px] bg-white p-8 shadow-[0_0_0_1px_rgba(0,0,0,.05)] sm:p-10">
          <p className="text-[15px] font-semibold text-muted">Without Knotfy</p>
          <ul className="mt-6 space-y-4">{BEFORE.map((x) => <li key={x} className="flex gap-3 text-[16px] leading-snug text-ink-2"><Cross />{x}</li>)}</ul>
        </Reveal>
        <Reveal delay={100} className="relative overflow-hidden rounded-[30px] bg-[#06140c] p-8 text-white sm:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#00c46a]/30 blur-[90px]" aria-hidden />
          <p className="relative text-[15px] font-semibold text-[#3ee08f]">With Knotfy</p>
          <ul className="relative mt-6 space-y-4">{AFTER.map((x) => <li key={x} className="flex gap-3 text-[16px] leading-snug text-white/90"><Check className="text-[#3ee08f]" />{x}</li>)}</ul>
        </Reveal>
      </div>
    </section>
  );
}

/* ───────────────────────── use cases ───────────────────────── */

const USES: { t: string; who: string; links: [string, string][]; learn: string; tint: string; icon: string; ink: string }[] = [
  { t: "Fashion & bags", who: "Boutiques, thrift and made-to-order", links: [["ig", "/amaka/ig"], ["tt", "/amaka/tt"], ["status", "/amaka/status"]], learn: "Instagram brings the most chats, but Status buyers pay twice as fast.", tint: "#ffe9f1", icon: "M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0", ink: "#c2185b" },
  { t: "Cakes & food", who: "Bakers, caterers and food vendors", links: [["status", "/chopbox/status"], ["qr", "/chopbox/flyer"]], learn: "The flyers in the estate bring most of the weekend orders.", tint: "#fff3dc", icon: "M4 20h16M5 20v-7h14v7M8 13v-3M12 13v-3M16 13v-3M8 7h.01M12 7h.01M16 7h.01", ink: "#a15c00" },
  { t: "Hair & beauty", who: "Wigs, skincare, salons and MUAs", links: [["tt", "/glowbar/tt"], ["ig", "/glowbar/ig"]], learn: "TikTok tutorials bring new buyers. Status brings the repeat ones.", tint: "#efe9ff", icon: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z", ink: "#5a2dc8" },
  { t: "Phones & gadgets", who: "Phone plugs, accessories and repairs", links: [["fb", "/techplug/fb"], ["x", "/techplug/x"]], learn: "Facebook chats ask a lot of questions. X chats actually buy.", tint: "#e6f1ff", icon: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2", ink: "#1a5fd0" },
  { t: "Services & events", who: "Planners, photographers, tailors", links: [["ig", "/byada/ig"], ["page", "/p/byada"]], learn: "Buyers who view the profile page first book bigger packages.", tint: "#e3f9ee", icon: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4", ink: "#05663a" },
  { t: "Real estate & cars", who: "Agents, dealers and rentals", links: [["ads", "/homesbyobi/ads"], ["web", "/homesbyobi/web"]], learn: "Paid ads bring three times the chats of free posts. Now there's proof.", tint: "#f1f1ee", icon: "M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5", ink: "#3a3a36" },
];

export function UseCases() {
  return (
    <section className="mx-auto max-w-[1180px] px-4 py-28 sm:px-8 sm:py-36">
      <SectionHead eyebrow="Made for your kind of business" title="Whatever you sell, know what's working." sub="Here's how different sellers set up their links, and the kind of answer Knotfy gives them." />
      <div className="mt-16 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {USES.map((u, i) => (
          <Reveal key={u.t} delay={(i % 3) * 70} className="card-hover flex flex-col rounded-[28px] bg-[#f5f5f7] p-7">
            <span className="grid h-12 w-12 place-items-center rounded-[15px]" style={{ background: u.tint, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.04)" }} aria-hidden>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={u.ink} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={u.icon} /></svg>
            </span>
            <h3 className="mt-5 text-[22px] font-semibold tracking-[-0.025em] text-ink">{u.t}</h3>
            <p className="mt-1 text-[14.5px] text-muted">{u.who}</p>
            <div className="mt-5 space-y-2">
              {u.links.map(([k, l]) => (
                <div key={l} className="flex items-center gap-2.5 rounded-[14px] bg-white px-3 py-2 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
                  <ChannelIcon k={k} size={26} /><span className="font-mono text-[13px] text-ink-2">{l}</span>
                </div>
              ))}
            </div>
            <div className="mt-auto pt-6">
              <p className="text-[12px] font-semibold uppercase tracking-[.06em] text-faint">What they find out</p>
              <p className="mt-1.5 text-[15.5px] font-medium leading-snug text-ink">“{u.learn}”</p>
            </div>
          </Reveal>
        ))}
      </div>
      <p className="mt-8 text-center text-[13px] text-faint">Illustrative examples of the insights Knotfy shows.</p>
    </section>
  );
}

/* ───────────────────────── product feature rows ───────────────────────── */

function LinksMock() {
  const rows: [string, string, string, number][] = [["ig", "Instagram bio", "/amaka/ig", 214], ["status", "WhatsApp Status", "/amaka/status", 168], ["tt", "TikTok", "/amaka/tt", 121], ["fb", "Facebook", "/amaka/fb", 46], ["qr", "Shop flyer", "/amaka/flyer", 31]];
  const max = rows[0][3];
  return (
    <div className="space-y-2">
      {rows.map(([k, n, l, c]) => (
        <div key={l} className="flex items-center gap-3 rounded-[16px] bg-white px-3.5 py-2.5 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
          <ChannelIcon k={k} size={32} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2"><p className="truncate text-[13.5px] font-medium text-ink">{n}</p><p className="text-[13px] font-semibold tabular text-ink">{c} chats</p></div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[.05]"><div className="h-full rounded-full bg-brand" style={{ width: `${(c / max) * 100}%` }} /></div>
            <p className="mt-1 font-mono text-[11.5px] text-muted">{l}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function ScreenshotMock() {
  return (
    <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
      <div className="rounded-[18px] bg-[#1c1c1e] p-4 text-white shadow-lg">
        <p className="text-[11px] uppercase tracking-[.08em] text-white/50">Bank alert</p>
        <p className="mt-2 text-[13px] leading-snug text-white/85">Credit: NGN 25,000.00<br />From: CHIOMA OKAFOR<br />Narr: tote bag IG-K7Q2</p>
      </div>
      <div className="mx-auto grid h-9 w-9 place-items-center rounded-full bg-white text-brand shadow-[0_0_0_1px_rgba(0,0,0,.06)]" aria-hidden>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </div>
      <div className="rounded-[18px] bg-white p-4 shadow-[0_10px_30px_-14px_rgba(0,0,0,.25)]">
        <p className="text-[11px] font-semibold uppercase tracking-[.08em] text-brand">Sale logged</p>
        <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em] tabular text-ink">₦25,000</p>
        <p className="mt-1 text-[12.5px] text-muted">Chioma O. · Tote bag</p>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#e3f9ee] px-2 py-0.5 text-[11.5px] font-semibold text-[#05663a]">Instagram bio</p>
      </div>
    </div>
  );
}

function CustomersMock() {
  const rows: [string, string, string, string][] = [["Chioma O.", "3 orders", "₦71,500", "Instagram"], ["Tunde A.", "1 order", "₦18,000", "Status"], ["Ngozi E.", "5 orders", "₦132,000", "TikTok"], ["Bola K.", "2 orders", "₦40,000", "Flyer"]];
  return (
    <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
      <div className="grid grid-cols-[1.3fr_1fr_1fr] gap-2 border-b border-black/[.05] px-4 py-2.5 text-[11.5px] font-semibold uppercase tracking-[.06em] text-faint"><span>Customer</span><span>Spent</span><span>Found you on</span></div>
      {rows.map(([n, o, v, c]) => (
        <div key={n} className="grid grid-cols-[1.3fr_1fr_1fr] items-center gap-2 border-b border-black/[.04] px-4 py-3 text-[13.5px] last:border-0">
          <span><span className="block font-medium text-ink">{n}</span><span className="text-[12px] text-muted">{o}</span></span>
          <span className="font-semibold tabular text-ink">{v}</span><span className="text-ink-2">{c}</span>
        </div>
      ))}
    </div>
  );
}

function ExploreMock() {
  const s: [string, string, string][] = [["Amaka Bags", "Fashion · Lagos", "#0f2a1e"], ["Chop Box", "Food · Abuja", "#7a3b00"], ["Glow Bar", "Beauty · Enugu", "#5a2d82"]];
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13.5px] text-muted shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        handmade bags in Lagos
      </div>
      {s.map(([n, m, c]) => (
        <div key={n} className="flex items-center gap-3 rounded-[16px] bg-white px-3.5 py-3 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
          <span className="grid h-10 w-10 place-items-center rounded-full text-[15px] font-semibold text-white" style={{ background: c }}>{n[0]}</span>
          <div className="flex-1"><p className="text-[14px] font-medium text-ink">{n}</p><p className="text-[12.5px] text-muted">{m}</p></div>
          <span className="rounded-full bg-[#00c46a] px-3 py-1 text-[12px] font-semibold text-[#06140c]">Chat</span>
        </div>
      ))}
    </div>
  );
}

const FEATURES: { k: string; t: string; b: string; pts: string[]; v: React.ReactNode }[] = [
  { k: "Your WhatsApp link", t: "A professional link buyers actually tap.", b: "Swap the long wa.me link for a clean one with your business name. It opens your profile, with your products, terms and every social account, and a WhatsApp button buyers tap to order. Your logo and photo show wherever you share it.", pts: ["knotfy.com/yourbusiness", "Picture previews on WhatsApp, Instagram and Facebook", "A ready message so buyers know what to say"], v: <LinkCompareMock /> },
  { k: "Tracked links", t: "One link for every place you post.", b: "Your main link opens your profile, and its WhatsApp button starts the chat with a ready message. Add a version for each place you post, and see exactly how many chats each one brings.", pts: ["Short, clean names like /amaka/ig", "Facebook and TikTok links set up for you", "Unlimited channels on Pro"], v: <LinksMock /> },
  { k: "Chat tags", t: "Every chat tells you where it came from.", b: "A tiny ref code rides along with the buyer's first message. You see at a glance that this chat came from your Instagram bio, not your Status.", pts: ["Works with regular WhatsApp and WhatsApp Business", "Turn tags off per link if you prefer", "No API approval, nothing to install"], v: <RefDemo /> },
  { k: "Sales in seconds", t: "Screenshot in. Sale logged.", b: "Drop in a bank alert or payment screenshot. Knotfy reads the amount, the buyer and the ref, and files the sale under the post that earned it.", pts: ["Or paste the buyer's first message", "Revenue sorted by channel automatically", "You confirm before anything is saved"], v: <ScreenshotMock /> },
  { k: "Opens the app", t: "Buyers land in WhatsApp, not a login page.", b: "Instagram and TikTok often open plain WhatsApp links inside their own browser, stranding buyers on a web page. Knotfy goes straight to the app.", pts: ["Smart handling for in-app browsers", "Fast pages that load on slow data", "Picture previews when you share your link"], v: <AppOpenDemo /> },
  { k: "Profile page", t: "A page that makes buyers trust you.", b: "Your logo, cover photo, product pictures and every social in one place, plus facts Knotfy can confirm, like how long you've kept the same number.", pts: ["Delivery, payment and refund terms up front", "Report button that protects real sellers", "Listed on Google with Pro"], v: <TrustDemo /> },
  { k: "Ban protection", t: "Banned? Lose nothing.", b: "Add a backup number once. If WhatsApp bans your main line, one tap points every link, bio and printed QR code at the backup.", pts: ["No reprinting, no re-posting", "Customer book keeps every buyer safe", "Switch back any time"], v: <BanSwitchDemo /> },
  { k: "Customer book", t: "Know who buys, how often, and from where.", b: "Every buyer you log goes into your customer book with what they spent and where they found you, so you can bring the best ones back.", pts: ["Spot your top customers in one glance", "Your assistant drafts the win-back message", "Export to CSV on Pro"], v: <CustomersMock /> },
  { k: "Monday report", t: "Your money, by channel, every week.", b: "Each Monday you get what sold, where it came from and what to post more of, straight to your email.", pts: ["Revenue and chats per platform", "Best day and time to post", "Clear next moves, not just charts"], v: <ReportDemo /> },
  { k: "QR codes", t: "Print once. It never goes stale.", b: "Put your QR code on flyers, packaging and receipts. Change your number any time and every printed code keeps working.", pts: ["A separate code per flyer or shop", "See which flyer brought the order", "High-resolution download"], v: <QrDemo /> },
  { k: "Ads with Boost", t: "We run your ads. You answer the chats.", b: "Pick a photo and a budget from ₦5,000. AI writes the ad, we launch it on Instagram and Facebook, and its button opens your WhatsApp through a tracked link.", pts: ["3, 7 or 14 days, in the cities you choose", "No ads account needed", "See the chats, sales and money each ad brought"], v: <AdMock /> },
  { k: "Knotfy Explore", t: "Get found by new buyers.", b: "Pro sellers are listed in Knotfy Explore and on Google, so people searching for what you sell can find you and chat in one tap.", pts: ["Search by what you sell and where", "Featured placement on Business", "Every chat from Explore is tracked too"], v: <ExploreMock /> },
];

export function FeatureRows() {
  return (
    <section className="mx-auto max-w-[1180px] space-y-6 px-4 pb-28 sm:px-8">
      {FEATURES.map((f, i) => (
        <Reveal key={f.k} className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[36px] bg-[#f5f5f7] p-7 sm:p-12 lg:grid-cols-2 lg:gap-14">
          <div className={i % 2 ? "lg:order-2" : ""}>
            <p className="text-[16px] font-semibold tracking-[-0.015em] text-brand">{f.k}</p>
            <h3 className="mt-2 text-[30px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[40px]">{f.t}</h3>
            <p className="mt-4 text-[17px] leading-[1.55] text-muted">{f.b}</p>
            <ul className="mt-6 space-y-2.5">{f.pts.map((p) => <li key={p} className="flex gap-2.5 text-[15.5px] text-ink-2"><Check />{p}</li>)}</ul>
          </div>
          <div className={`rounded-[26px] bg-white/60 p-4 shadow-[inset_0_0_0_1px_rgba(0,0,0,.03)] sm:p-6 ${i % 2 ? "lg:order-1" : ""}`}>{f.v}</div>
        </Reveal>
      ))}
    </section>
  );
}

/* ───────────────────────── compare ───────────────────────── */

type Cell = boolean | string;
const COMPARE: [string, Cell, Cell, Cell][] = [
  ["Opens the WhatsApp app", true, true, "Sometimes"],
  ["Tells you which post brought each chat", true, false, "Clicks only"],
  ["Revenue by platform", true, false, false],
  ["Log sales from a payment screenshot", true, false, false],
  ["Keeps working if your number is banned", true, false, "Edit by hand"],
  ["Profile page with photos and socials", true, false, true],
  ["AI assistant for posts, captions and follow-ups", true, false, false],
  ["Weekly money report", true, false, false],
];

function CellView({ v }: { v: Cell }) {
  if (v === true) return <span className="inline-grid h-7 w-7 place-items-center rounded-full bg-[#e3f9ee]"><Check className="!mt-0 text-brand" /></span>;
  if (v === false) return <span className="inline-grid h-7 w-7 place-items-center rounded-full bg-black/[.04] text-faint">–</span>;
  return <span className="text-[13px] text-muted">{v}</span>;
}

export function CompareSection() {
  return (
    <section className="bg-[#f5f5f7] py-28 sm:py-36">
      <SectionHead eyebrow="Compare" title="More than a link." sub="A plain WhatsApp link gets you chats. A link-in-bio page gets you clicks. Knotfy tells you which ones turned into money." />
      <Reveal className="mx-auto mt-14 max-w-[960px] px-4 sm:px-8">
        <div className="overflow-x-auto rounded-[28px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
          <table className="w-full min-w-[620px] text-left">
            <thead>
              <tr className="border-b border-black/[.06] text-[14px]">
                <th className="px-6 py-5 font-medium text-muted">Feature</th>
                <th className="bg-[#f0fbf5] px-4 py-5 text-center font-semibold text-ink">Knotfy</th>
                <th className="px-4 py-5 text-center font-medium text-muted">Plain wa.me link</th>
                <th className="px-4 py-5 text-center font-medium text-muted">Link-in-bio page</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([f, a, b, c]) => (
                <tr key={f} className="border-b border-black/[.04] last:border-0">
                  <td className="px-6 py-4 text-[15px] text-ink-2">{f}</td>
                  <td className="bg-[#f0fbf5] px-4 py-4 text-center"><CellView v={a} /></td>
                  <td className="px-4 py-4 text-center"><CellView v={b} /></td>
                  <td className="px-4 py-4 text-center"><CellView v={c} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
    </section>
  );
}

/* ───────────────────────── trust strip ───────────────────────── */

const TRUST: [string, string, string][] = [
  ["M12 3l7.5 3v5.5c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V6z", "Payments by Paystack", "Card, transfer and USSD, handled by Nigeria's leading payment company."],
  ["M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0M9 12l2 2 4-4", "Your data stays yours", "We never sell your data or your customers'. No full IP addresses stored."],
  ["M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2", "AI that stays private", "Only what you upload is read, and it's never used to train AI models."],
  ["M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2", "Works with your WhatsApp", "Regular WhatsApp or WhatsApp Business. No API approval, nothing to install."],
];

export function TrustStrip() {
  return (
    <section className="mx-auto max-w-[1180px] px-4 py-24 sm:px-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TRUST.map(([d, t, b], i) => (
          <Reveal key={t} delay={i * 60} className="rounded-[26px] bg-[#f5f5f7] p-6">
            <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-white text-brand shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
            </span>
            <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.015em] text-ink">{t}</h3>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{b}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── FAQ (any list) ───────────────────────── */

export function FaqList({ title = "Questions.", items }: { title?: string; items: [string, string][] }) {
  return (
    <section className="mx-auto max-w-[800px] px-5 py-28 sm:px-8">
      <Reveal><h2 className="text-center text-[40px] font-semibold tracking-[-0.045em] text-ink sm:text-[56px]">{title}</h2></Reveal>
      <div className="mt-12 divide-y divide-black/[.07] border-y border-black/[.07]">
        {items.map(([q, a]) => (
          <details key={q} className="group py-1">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[18px] font-semibold tracking-[-0.015em] text-ink">
              {q}<span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/[.05] text-[18px] text-ink-2 transition duration-300 group-open:rotate-45">+</span>
            </summary>
            <p className="pb-6 pr-10 text-[16px] leading-relaxed text-muted">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── AI assistant ───────────────────────── */

const DAY: [string, string, string][] = [
  ["Monday, 8:00", "Your money report lands", "“Last week: ₦184,000 from 23 sales. TikTok led for the first time. Post two more videos this week.”"],
  ["10:30", "A payment comes in", "You drop in the bank alert. Your assistant logs ₦25,000 from Chioma, credited to your Instagram bio."],
  ["13:00", "Time to post", "You snap the new arrivals. Your assistant writes three captions, one in Pidgin, each with the right tracked link."],
  ["16:45", "A tricky buyer", "“Last price?” Your assistant drafts a friendly reply that holds your price and still closes the sale."],
  ["19:00", "Bring them back", "Five buyers haven't ordered in 60 days. Your assistant writes a message for each, ready to send."],
];

export function AgentDay() {
  return (
    <section className="bg-[#f5f5f7] py-28 sm:py-36">
      <SectionHead eyebrow="A day with your assistant" title="It works while you sell." sub="Here's what a normal day looks like when the busywork is handled for you." />
      <div className="relative mx-auto mt-16 max-w-[820px] px-4 sm:px-8">
        <div className="absolute bottom-6 left-[37px] top-6 w-px bg-gradient-to-b from-brand/50 via-[#6a4dff]/40 to-transparent sm:left-[45px]" aria-hidden />
        <div className="space-y-4">
          {DAY.map(([time, t, b], i) => (
            <Reveal key={time} delay={i * 60} className="relative flex gap-5">
              <span className="relative z-10 mt-6 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-white shadow-[0_0_0_4px_#f5f5f7,0_0_0_5px_rgba(10,159,92,.35)] sm:ml-2"><span className="h-2 w-2 rounded-full bg-brand" /></span>
              <div className="flex-1 rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
                <p className="text-[13px] font-semibold text-brand">{time}</p>
                <h3 className="mt-1 text-[19px] font-semibold tracking-[-0.02em] text-ink">{t}</h3>
                <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{b}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const EXAMPLES: { ask: string; reply: string; tag: string }[] = [
  { tag: "Captions", ask: "New ankara bags just came in. ₦18k. Write my Status post.", reply: "Fresh ankara drop! 🔥 Handmade, roomy, and only ₦18,000. Few pieces only, no restock this month. Tap to order before e finish 👉 knotfy.com/amaka/status" },
  { tag: "Replies", ask: "Buyer said: “₦18k is too much, last price?”", reply: "I understand! This one is handmade with full lining, so ₦18,000 is already our best price. I can add free delivery within Lekki today if you order now. Should I reserve one for you?" },
  { tag: "Follow-ups", ask: "Who should I message this week?", reply: "5 buyers spent over ₦40,000 with you but haven't ordered in 60+ days. Ngozi bought 5 times from TikTok. Here's a message for each, mentioning what they bought last." },
];

export function AgentExamples() {
  return (
    <section className="mx-auto max-w-[1180px] px-4 py-28 sm:px-8 sm:py-36">
      <SectionHead eyebrow="See it in action" title="Ask in plain words. Get work you can use." sub="In English or Pidgin. Your assistant knows your products, your links and your numbers." />
      <div className="mt-16 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {EXAMPLES.map((e, i) => (
          <Reveal key={e.tag} delay={i * 80} className="flex flex-col rounded-[30px] bg-[#f5f5f7] p-6">
            <p className="text-[13px] font-semibold uppercase tracking-[.06em] text-faint">{e.tag}</p>
            <div className="mt-4 ml-auto w-[88%] rounded-[20px] rounded-br-[6px] bg-ink px-4 py-3 text-[14.5px] leading-snug text-white">{e.ask}</div>
            <div className="mt-3 w-[94%] rounded-[20px] rounded-bl-[6px] bg-white px-4 py-3.5 text-[14.5px] leading-relaxed text-ink-2 shadow-[0_8px_24px_-14px_rgba(0,0,0,.25)]">
              <p className="mb-1.5 bg-gradient-to-r from-[#0a9f5c] via-[#6a4dff] to-[#0a84ff] bg-clip-text text-[12px] font-semibold text-transparent">Knotfy Agent</p>
              {e.reply}
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function AgentControls() {
  const items: [string, string][] = [
    ["You approve everything", "Nothing is saved, posted or sent until you say so. Your assistant drafts, you decide."],
    ["Private by default", "Only what you paste or upload is read. It's never used to train AI models, and screenshots aren't kept."],
    ["Knows your business", "It uses your products, prices, links and sales history, so answers fit how you actually sell."],
    ["Speaks like your buyers", "English, Pidgin or a mix. Friendly, short and ready for WhatsApp."],
  ];
  return (
    <section className="mx-auto max-w-[1180px] px-4 pb-28 sm:px-8">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Reveal className="rounded-[32px] bg-[#f5f5f7] p-8 sm:p-10">
          <h3 className="text-[30px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[38px]">You stay in control.</h3>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {items.map(([t, b]) => (
              <div key={t}><p className="flex gap-2 text-[16.5px] font-semibold text-ink"><Check />{t}</p><p className="mt-1.5 pl-[26px] text-[14.5px] leading-relaxed text-muted">{b}</p></div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={100} className="rounded-[32px] bg-[#06140c] p-8 text-white sm:p-10">
          <h3 className="text-[24px] font-semibold tracking-[-0.03em]">AI actions on every plan</h3>
          <p className="mt-2 text-[15px] text-white/60">One action is one answer: a logged screenshot, a caption set, a reply or a follow-up list.</p>
          <div className="mt-8 space-y-3">
            {TIERS.map((t) => (
              <div key={t} className="flex items-center justify-between rounded-[18px] bg-white/[.06] px-5 py-4 ring-1 ring-white/10">
                <div><p className="text-[16px] font-semibold">{TIER_INFO[t].name}</p><p className="text-[13px] text-white/50">{price(t, "monthly").label} a month</p></div>
                <p className="text-[22px] font-semibold tracking-[-0.03em] tabular">{LIMITS[t].ai.toLocaleString()}<span className="ml-1 text-[13px] font-normal text-white/50">/ month</span></p>
              </div>
            ))}
          </div>
          <Link href="/signup" className="mt-8 flex h-12 items-center justify-center rounded-full bg-[#00c46a] text-[15px] font-semibold text-[#06140c] transition hover:bg-[#3ee08f]">Try the agent free for 7 days</Link>
        </Reveal>
      </div>
    </section>
  );
}

/* ───────────────────────── pricing extras ───────────────────────── */

type Row = [string, (t: (typeof TIERS)[number]) => Cell];
const PLAN_ROWS: [string, Row[]][] = [
  ["Links & tracking", [
    ["Professional WhatsApp link with your name", () => true],
    ["Business links", (t) => LIMITS[t].links.toLocaleString()],
    ["Channels per link", (t) => (LIMITS[t].channels >= 1000 ? "Unlimited" : `Up to ${LIMITS[t].channels}`)],
    ["Chat tags and click tracking", () => true],
    ["Picture previews on WhatsApp", () => true],
    ["QR codes for print", () => true],
  ]],
  ["Sales & insights", [
    ["Log sales and revenue by channel", () => true],
    ["Customer book", () => true],
    ["Full insights (best times, value per chat)", (t) => LIMITS[t].allInsights],
    ["Monday money report", (t) => LIMITS[t].weeklyEmail],
    ["CSV export", (t) => LIMITS[t].csv],
  ]],
  ["Profile & growth", [
    ["Profile page with logo, photos and socials", () => true],
    ["Ban switch and backup number", () => true],
    ["Listed in Knotfy Explore and Google", (t) => LIMITS[t].explore],
    ["Featured placement in Explore", (t) => LIMITS[t].featured],
  ]],
  ["Ads", [
    ["Run Instagram and Facebook ads with Boost", () => true],
    ["Boost service fee", (t) => `${Math.round(LIMITS[t].boostFee * 100)}%`],
  ]],
  ["AI assistant", [
    ["AI actions a month", (t) => LIMITS[t].ai.toLocaleString()],
    ["Sales from screenshots, captions, replies", () => true],
  ]],
  ["Support", [
    ["Email support", () => true],
    ["Priority support", (t) => t === "business"],
  ]],
];

export function PlanCompare() {
  return (
    <section className="mx-auto max-w-[1080px] px-4 py-28 sm:px-8">
      <SectionHead eyebrow="Compare plans" title="Everything in each plan." className="!px-0" />
      <Reveal className="mt-14 overflow-x-auto rounded-[28px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
        <table className="w-full min-w-[640px] text-left">
          <thead className="sticky top-0">
            <tr className="border-b border-black/[.06]">
              <th className="px-6 py-5 text-[14px] font-medium text-muted">Plan</th>
              {TIERS.map((t) => (
                <th key={t} className={`px-4 py-5 text-center ${t === "pro" ? "bg-[#f0fbf5]" : ""}`}>
                  <p className="text-[16px] font-semibold text-ink">{TIER_INFO[t].name}</p>
                  <p className="text-[13px] font-normal text-muted">{price(t, "monthly").label}/mo</p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PLAN_ROWS.map(([group, rows]) => (
              <Fragment key={group}>
                <tr><td colSpan={4} className="bg-[#fafaf8] px-6 py-3 text-[12.5px] font-semibold uppercase tracking-[.06em] text-faint">{group}</td></tr>
                {rows.map(([label, f]) => (
                  <tr key={label} className="border-b border-black/[.04]">
                    <td className="px-6 py-4 text-[15px] text-ink-2">{label}</td>
                    {TIERS.map((t) => <td key={t} className={`px-4 py-4 text-center text-[14.5px] font-medium text-ink ${t === "pro" ? "bg-[#f0fbf5]" : ""}`}><CellView v={f(t)} /></td>)}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </Reveal>
    </section>
  );
}

export function PaysForItself() {
  const orders = [8000, 15000, 40000];
  const pro = price("pro", "monthly").amount / 100;
  return (
    <section className="bg-[#f5f5f7] py-28 sm:py-36">
      <SectionHead eyebrow="Do the maths" title="One extra sale and it's paid for." sub={`Pro costs ₦${pro.toLocaleString()} a month. Here's what that looks like next to a single order.`} />
      <div className="mx-auto mt-16 grid max-w-[1080px] grid-cols-1 gap-4 px-4 sm:px-8 md:grid-cols-3">
        {orders.map((o, i) => {
          const pct = Math.round((pro / o) * 100);
          return (
            <Reveal key={o} delay={i * 80} className="rounded-[28px] bg-white p-8 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
              <p className="text-[14px] text-muted">If your average order is</p>
              <p className="mt-1 text-[40px] font-semibold tracking-[-0.045em] tabular text-ink">₦{o.toLocaleString()}</p>
              <div className="mt-5 h-2 overflow-hidden rounded-full bg-black/[.05]"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(pct, 100)}%` }} /></div>
              <p className="mt-3 text-[15px] leading-snug text-ink-2">{pct >= 100 ? <>One sale covers <b className="font-semibold text-ink">{Math.round((o / pro) * 100)}%</b> of Pro.</> : <>Pro is <b className="font-semibold text-ink">{pct}%</b> of just one sale.</>}</p>
            </Reveal>
          );
        })}
      </div>
      <p className="mx-auto mt-10 max-w-xl px-5 text-center text-[15.5px] leading-relaxed text-muted">And once you know which post sells, you stop paying for the ones that don&apos;t. That alone usually saves more than the plan costs.</p>
    </section>
  );
}

export const BILLING_FAQ: [string, string][] = [
  ["How does the free trial work?", "You get 7 days of every Pro feature. Add a card to start (we check it with ₦50 and refund it straight away), and your plan begins when the trial ends. Cancel any time before that and you pay nothing. Prefer not to add a card? You can take a 3-day trial instead."],
  ["How do I pay?", "By card, bank transfer or USSD through Paystack. Choose auto-renew, or pay once for a month or a year with no automatic charge."],
  ["Can I change or cancel my plan?", "Yes, any time from Billing. If you cancel auto-renew, you keep your plan until the end of the time you've paid for, and you won't be charged again."],
  ["What's the yearly discount?", "Pay yearly and you get 12 months for the price of 10. That's two months free."],
  ["What happens when my plan ends?", "You get a 3-day grace period with reminders. After that your links pause, but nothing is deleted and your link names stay reserved for 90 days."],
  ["Is my payment safe?", "Payments are handled by Paystack, one of Africa's leading payment companies. Knotfy never sees or stores your full card number."],
];

/* ───────────────────────── about extras ───────────────────────── */

const ROADMAP: [string, string, string][] = [
  ["Live", "Professional WhatsApp links", "A branded link to your profile: your name, logo, photos, every social and a one-tap WhatsApp button."],
  ["Live", "Tracking and sales logging", "Every chat labelled with the post that brought it, and revenue by platform."],
  ["Live", "AI assistant", "Sales from screenshots, captions, posts, follow-ups and the Monday report."],
  ["Live", "Business pages and Explore", "A page buyers trust, and a place for new buyers to find you."],
  ["Live", "Ads with Boost", "Instagram and Facebook ads written by AI, run by us, tracked to the sale."],
  ["Next", "Verified seller badge", "A badge for sellers whose identity and business we've checked."],
  ["Next", "Payment links", "Send a Knotfy pay link in the chat, and the sale logs itself when the buyer pays."],
  ["Later", "Assistant replies on WhatsApp", "Your assistant answering common questions for you, with your approval."],
];

export function Roadmap() {
  return (
    <section className="mx-auto max-w-[1080px] px-4 py-28 sm:px-8">
      <SectionHead eyebrow="What we're building" title="Live today, and coming next." className="!px-0" />
      <div className="mt-14 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ROADMAP.map(([s, t, b], i) => (
          <Reveal key={t} delay={(i % 4) * 60} className="rounded-[24px] bg-[#f5f5f7] p-6">
            <span className={`inline-flex rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${s === "Live" ? "bg-[#e3f9ee] text-[#05663a]" : s === "Next" ? "bg-[#efe9ff] text-[#5a2dc8]" : "bg-black/[.06] text-ink-2"}`}>{s}</span>
            <h3 className="mt-4 text-[18px] font-semibold tracking-[-0.02em] text-ink">{t}</h3>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{b}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── the link itself ───────────────────────── */

/** A plain wa.me link next to a Knotfy link, as a buyer sees them in a post. */
export function LinkCompareMock() {
  return (
    <div className="space-y-3">
      <div className="rounded-[20px] bg-white p-4 opacity-80 shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
        <p className="text-[11.5px] font-semibold uppercase tracking-[.06em] text-faint">Before</p>
        <p className="mt-2 break-all font-mono text-[13px] leading-snug text-[#3b6fd6] underline decoration-[#3b6fd6]/40">https://wa.me/2348031234567?text=Hi%20I%20saw%20your%20post%20on%20Instagram</p>
        <p className="mt-2 text-[12.5px] text-muted">Long, random, looks like spam. No picture, no name.</p>
      </div>
      <div className="rounded-[20px] bg-white p-4 shadow-[0_0_0_2px_rgba(10,159,92,.35),0_16px_40px_-20px_rgba(10,159,92,.5)]">
        <p className="text-[11.5px] font-semibold uppercase tracking-[.06em] text-brand">With Knotfy</p>
        <div className="mt-2 overflow-hidden rounded-[14px] bg-[#f5f5f7]">
          <div className="h-20 bg-gradient-to-br from-[#2b1a10] via-[#6b4426] to-[#c99a6b]" />
          <div className="flex items-center gap-3 p-3">
            <span className="-mt-8 grid h-11 w-11 shrink-0 place-items-center rounded-full border-[3px] border-[#f5f5f7] bg-[#0f2a1e] text-[16px] font-semibold text-white">A</span>
            <div className="min-w-0"><p className="truncate text-[14px] font-semibold text-ink">Amaka Bags</p><p className="truncate text-[12px] text-muted">Handmade leather bags · Lagos</p></div>
          </div>
        </div>
        <p className="mt-2.5 font-mono text-[14px] font-medium text-[#0a7d48]">knotfy.com/amaka</p>
        <p className="mt-1 text-[12.5px] text-muted">Your name, your photo, one tap to chat.</p>
      </div>
    </div>
  );
}

export function LinkSection() {
  return (
    <section className="mx-auto max-w-[1180px] px-4 py-28 sm:px-8 sm:py-36">
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <Reveal>
          <Eyebrow>It starts with your link</Eyebrow>
          <h2 className="mt-3 text-[40px] font-semibold leading-[1.03] tracking-[-0.05em] text-ink sm:text-[60px]">A WhatsApp link buyers actually tap.</h2>
          <p className="mt-6 text-[18px] leading-[1.55] text-muted sm:text-[20px]">Most sellers post every day with no way for buyers to reach them in one tap. Or they paste a long wa.me link full of numbers that looks like spam. Knotfy gives your business one clean, branded link to your profile, with your products, every social account and a WhatsApp button that opens your chat instantly.</p>
          <ul className="mt-7 space-y-3">
            {["Your own name: knotfy.com/yourbusiness", "Shows your logo and photo when shared on WhatsApp, Instagram and more", "Opens the WhatsApp app with a ready message, not a web page", "One link for every bio, post, Status, flyer and ad"].map((x) => <li key={x} className="flex gap-2.5 text-[16px] text-ink-2"><Check />{x}</li>)}
          </ul>
        </Reveal>
        <Reveal delay={100} className="rounded-[32px] bg-[#f5f5f7] p-5 sm:p-8"><LinkCompareMock /></Reveal>
      </div>
    </section>
  );
}

/* ───────────────────────── the whole platform ───────────────────────── */

export const PILLARS: { k: string; t: string; b: string; d: string; c: string; href: string }[] = [
  { k: "Link", t: "Your WhatsApp link", b: "A short, branded link to your profile, your socials and your WhatsApp, with your logo and photo when shared.", d: "M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1", c: "#0a9f5c", href: "/product" },
  { k: "Page", t: "Your business page", b: "Logo, cover, product photos, every social and your delivery terms. A page that makes buyers trust you.", d: "M4 5h16v14H4zM4 9h16M8 13h5", c: "#0a84ff", href: "/product" },
  { k: "Tracking", t: "Know what sells", b: "Every chat is labelled with the post that brought it. Log sales in seconds and see revenue by platform.", d: "M4 19V5M4 19h16M8 15l4-4 3 3 5-6", c: "#e86f00", href: "/product" },
  { k: "AI assistant", t: "An assistant that works for you", b: "Logs sales from screenshots, writes captions and posts, and finds old customers worth messaging.", d: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z", c: "#6a4dff", href: "/agent" },
  { k: "Ads", t: "Ads we run for you", b: "Boost on Instagram and Facebook from ₦5,000. AI writes the ad, we launch it, and every chat it brings is tracked.", d: "M4 10v4l3 .5L9 20h2l-1-5.2L20 18V6L7 9.5 4 10z", c: "#e1306c", href: "/ads" },
  { k: "Protection", t: "Never lose a buyer", b: "If WhatsApp bans your number, one tap moves every link and QR code to your backup. Your customer book stays safe.", d: "M12 3l7.5 3v5.5c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V6z", c: "#067a46", href: "/product" },
];

export function PlatformSection({ eyebrow = "Everything in one link", title = "Not just a link. Your whole WhatsApp business." }: { eyebrow?: string; title?: string }) {
  return (
    <section className="bg-[#f5f5f7] py-28 sm:py-36">
      <SectionHead eyebrow={eyebrow} title={title} sub="Knotfy starts with a professional WhatsApp link and grows into everything around it: a page, tracking, an AI assistant, ads and protection." />
      <div className="mx-auto mt-16 grid max-w-[1180px] grid-cols-1 gap-4 px-4 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
        {PILLARS.map((p, i) => (
          <Reveal key={p.k} delay={(i % 3) * 70}>
            <Link href={p.href} className="card-hover group flex h-full flex-col rounded-[28px] bg-white p-7 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
              <span className="grid h-12 w-12 place-items-center rounded-[15px]" style={{ background: `${p.c}14`, boxShadow: `inset 0 0 0 1px ${p.c}22` }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={p.c} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={p.d} /></svg>
              </span>
              <p className="mt-5 text-[13px] font-semibold uppercase tracking-[.06em]" style={{ color: p.c }}>{p.k}</p>
              <h3 className="mt-1 text-[22px] font-semibold tracking-[-0.025em] text-ink">{p.t}</h3>
              <p className="mt-2 flex-1 text-[15.5px] leading-relaxed text-muted">{p.b}</p>
              <p className="mt-5 text-[14px] font-semibold text-ink">Learn more <span className="inline-block transition group-hover:translate-x-1">→</span></p>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── ads ───────────────────────── */

/** The Boost example on the website, made from a real seller's page (UCKAYLÉ), so visitors see a real ad. */
const AD_EXAMPLE_SLUG = "uckayle";
async function adExample() {
  try {
    const { db } = await import("@/lib/db");
    const l = await db.link.findUnique({ where: { slug: AD_EXAMPLE_SLUG }, select: { slug: true, title: true, bio: true, status: true, photos: { select: { id: true, kind: true }, orderBy: { position: "asc" } } } });
    if (!l || l.status !== "active") return null;
    const cover = l.photos.find((p) => p.kind === "photo")?.id;
    if (!cover) return null;
    const text = l.bio.replace(/[\p{Extended_Pictographic}\p{So}\u200d\ufe0f]/gu, "").replace(/\s*\n+\s*/g, " ").replace(/\s{2,}/g, " ").trim();
    const first = text.split(/(?<=[.!?])\s/)[0]?.slice(0, 110) || `Shop ${l.title}.`;
    return { slug: l.slug, title: l.title, cover, logo: l.photos.find((p) => p.kind === "logo")?.id ?? null, caption: `${first} Tap to chat and order on WhatsApp.` };
  } catch { return null; }
}

export async function AdMock() {
  const ex = await adExample();
  const name = ex?.title ?? "Amaka Bags";
  return (
    <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.06),0_30px_60px_-30px_rgba(0,0,0,.35)]">
      <div className="flex items-center gap-2.5 px-4 py-3">
        {ex?.logo
          ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/photo/${ex.logo}`} alt="" className="h-8 w-8 rounded-full object-cover" />
          : <span className="grid h-8 w-8 place-items-center rounded-full bg-[#0f2a1e] text-[13px] font-semibold text-white">{name[0]}</span>}
        <div className="flex-1"><p className="text-[13px] font-semibold text-ink">{name}</p><p className="text-[11px] text-muted">Sponsored</p></div>
        <span className="text-[18px] leading-none text-muted">···</span>
      </div>
      <p className="px-4 pb-3 text-[13px] leading-snug text-ink-2">{ex?.caption ?? "Handmade leather totes, made to order in Lagos. Free delivery in Lekki this week only. Tap to chat and order."}</p>
      {ex
        ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/photo/${ex.cover}`} alt={`${name} products`} className="aspect-square w-full object-cover" />
        : <div className="aspect-square bg-gradient-to-br from-[#2b1a10] via-[#7a4e2c] to-[#d6a777]" />}
      <div className="flex items-center justify-between gap-3 bg-[#f5f5f7] px-4 py-3">
        <div className="min-w-0"><p className="truncate text-[11.5px] text-muted">knotfy.com/{ex?.slug ?? "amaka"}</p><p className="truncate text-[13.5px] font-semibold text-ink">Chat with {name}</p></div>
        <span className="shrink-0 rounded-[8px] bg-[#00c46a] px-3 py-2 text-[12.5px] font-semibold text-[#06140c]">Send message</span>
      </div>
    </div>
  );
}

export function AdsSection({ cta = true }: { cta?: boolean }) {
  const steps: [string, string][] = [
    ["Pick a photo and a budget", "From ₦5,000, for 3, 7 or 14 days, in the cities you choose."],
    ["AI writes the ad", "Your assistant writes the headline and caption from your photo. Edit anything."],
    ["We launch it for you", "We run it on Instagram and Facebook. No ads account, no stress."],
    ["Every chat is tracked", "The ad's button opens your WhatsApp through a tracked link, so you see chats, sales and money made."],
  ];
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#fff5f8] to-white py-28 sm:py-36">
      <div className="mx-auto grid max-w-[1180px] grid-cols-1 items-center gap-14 px-4 sm:px-8 lg:grid-cols-[1.1fr_1fr]">
        <Reveal>
          <p className="text-[19px] font-semibold tracking-[-0.02em] text-[#e1306c] sm:text-[21px]">Knotfy Boost</p>
          <h2 className="mt-3 text-[40px] font-semibold leading-[1.03] tracking-[-0.05em] text-ink sm:text-[60px]">We run your ads. You answer the chats.</h2>
          <p className="mt-6 max-w-[560px] text-[18px] leading-[1.55] text-muted sm:text-[20px]">Want a rush of buyers? Boost puts your product in front of people on Instagram and Facebook, and sends them straight to your WhatsApp. And unlike most ads, you see exactly what it made you.</p>
          <ol className="mt-8 space-y-4">
            {steps.map(([t, b], i) => (
              <li key={t} className="flex gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-[13px] font-semibold text-white">{i + 1}</span>
                <div><p className="text-[16.5px] font-semibold text-ink">{t}</p><p className="mt-0.5 text-[15px] leading-relaxed text-muted">{b}</p></div>
              </li>
            ))}
          </ol>
          {cta && <Link href="/ads" className={btn("secondary", "lg", "mt-9 !h-12 !px-7")}>How Boost works</Link>}
        </Reveal>
        <Reveal delay={120}><AdMock /></Reveal>
      </div>
    </section>
  );
}
