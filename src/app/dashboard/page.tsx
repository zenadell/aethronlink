import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getOverview, getRecentHandoffs } from "@/lib/stats";
import { fmtMoney } from "@/lib/money";
import { Card } from "@/components/ui";
import { db } from "@/lib/db";
import { AreaChart } from "@/components/dash/area-chart";
import { Delta } from "@/components/dash/viz";
import { ChannelIcon, channelColor } from "@/components/channel-icon";
import { CountUp } from "@/components/motion";
import { CoachCard } from "@/components/dash/coach-card";
import { FirstRun } from "@/components/first-run";
import { ReviewPrompt } from "@/components/review-prompt";
import { cookies } from "next/headers";
import { access, googleListed, price } from "@/lib/plans";
import { UpgradeNudge, type NudgeData } from "@/components/upgrade-nudge";
import { GoogleFaster } from "@/components/google-faster";
import { Celebrate } from "@/components/celebrate";
import { LiquidLight, SeasonChip } from "@/components/liquid-light";
import { seasonFor } from "@/lib/season";
import { featureFor } from "@/lib/features";
import { GettingStarted, type Step } from "@/components/getting-started";
import { readSocials } from "@/lib/socials";
import { categoryName } from "@/lib/categories";
import { getCoach } from "@/lib/coach";
import type { ChannelOpt } from "@/components/log-sale";

export const metadata = { title: "Overview · Knotfy" };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
function ago(d: Date) {
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
const VIA: Record<string, { label: string; color: string }> = {
  instagram: { label: "Instagram app", color: "#ff6b9a" }, tiktok: { label: "TikTok app", color: "#5cc8ff" },
  facebook: { label: "Facebook app", color: "#6f9bff" }, x: { label: "X app", color: "#1d1d1f" },
  browser: { label: "Phone browser", color: "#0a9f5c" }, desktop: { label: "Desktop", color: "#7b61ff" },
};
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BLOCKS = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"];

function Stat({ label, value, extra, className = "" }: { label: string; value: React.ReactNode; extra?: React.ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 px-4 py-4 sm:px-5 sm:py-5 ${className}`}>
      <p className="text-[12.5px] text-muted">{label}</p>
      <p className="mt-1.5 truncate text-[24px] font-semibold leading-none tracking-[-0.03em] tabular text-ink sm:text-[28px]">{value}</p>
      <div className="mt-2 flex h-5 items-center gap-1.5 text-[12px] text-muted">{extra}</div>
    </div>
  );
}

function SectionHead({ title, sub, action }: { title: string; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
      <div className="min-w-0"><h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>{sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}</div>
      {action}
    </div>
  );
}

/** Loaded inside <Suspense> so a fresh daily AI coach generation never blocks the Overview page. */
async function CoachSection({ user, currency, sym, opts }: { user: { id: string; currency: string; businessName: string | null; name: string }; currency: string; sym: string; opts: ChannelOpt[] }) {
  const coach = await getCoach(user);
  return <CoachCard coach={coach} currency={currency} sym={sym} opts={opts} />;
}

function CoachSkeleton() {
  return (
    <section aria-busy="true" className="glass-card relative overflow-hidden rounded-[28px] p-5 sm:p-6">
      <div className="flex items-start gap-3.5">
        <div className="skel h-9 w-9 shrink-0 rounded-[11px]" />
        <div className="flex-1 space-y-2"><div className="skel h-3 w-36" /><div className="skel h-4 w-2/3" /></div>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-2.5 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="space-y-3 rounded-[16px] bg-[#fafaf8] p-4"><div className="skel h-4 w-24" /><div className="skel h-4 w-3/4" /><div className="skel h-12 w-full" /></div>)}
      </div>
    </section>
  );
}

async function googleFastEligibleSafe(user: Awaited<ReturnType<typeof requireUser>>) {
  return (await import("@/lib/google-fast")).googleFastEligible(user).catch(() => false);
}

/** Which Google upgrade to suggest (if any): not on Google yet → Pro; Pro → Business. */
async function upgradeNudge(user: Awaited<ReturnType<typeof requireUser>>): Promise<NudgeData | null> {
  const acc = access(user);
  if (!acc.linksLive || Date.now() - user.createdAt.getTime() < 864e5) return null; // let new sellers settle in first
  const listed = googleListed(user);
  const kind = !listed ? "pro" : acc.tier === "pro" ? "business" : null;
  if (!kind) return null;
  // Early days: a complete trial/Starter page is already on Google, so "Put me on Google" would be wrong.
  if (kind === "pro") {
    const first = await db.link.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, select: { id: true } });
    if (first && (await (await import("@/lib/google-fast")).onGoogle(user, first.id))) return null;
  }
  if (await db.userNotice.count({ where: { userId: user.id, readAt: null } })) return null; // one pop-up at a time
  const link = await db.link.findFirst({
    where: { userId: user.id }, orderBy: { createdAt: "asc" },
    select: { title: true, slug: true, city: true, category: true, bio: true, photos: { where: { kind: "photo" }, select: { id: true, name: true, price: true }, orderBy: { position: "asc" }, take: 3 } },
  });
  if (!link || (kind === "business" && !link.photos.length)) return null;
  const cat = link.category && link.category !== "other" ? categoryName(link.category) : "";
  const line = [cat, link.city ? `in ${link.city}` : ""].filter(Boolean).join(" ") || "Order on WhatsApp";
  return {
    kind, trial: acc.state === "trial", business: link.title, slug: link.slug, line,
    blurb: link.bio || `Chat with ${link.title} on WhatsApp. Delivery, payment and refund terms up front.`,
    price: price(kind, "monthly").label,
    products: link.photos.map((p) => ({ id: p.id, name: p.name, price: p.price != null ? fmtMoney(p.price, user.currency) : "" })),
  };
}

export default async function Overview() {
  const user = await requireUser();
  const [{ links, series, channels, totals, prev, heat, sources }, recent, allChats, allSales, withPhoto, hasReview, jar] = await Promise.all([
    getOverview(user.id), getRecentHandoffs(user.id, 8),
    db.handoff.count({ where: { link: { userId: user.id }, isBot: false } }),
    db.sale.count({ where: { link: { userId: user.id } } }),
    db.link.count({ where: { userId: user.id, previewImage: { not: null } } }),
    db.review.count({ where: { userId: user.id } }),
    cookies(),
  ]);
  const cur = user.currency;
  const sym = fmtMoney(0, cur).replace(/[\d.,\s]/g, "");

  if (links.length === 0) return <FirstRun name={user.name.split(" ")[0]} />;
  const nudge = await upgradeNudge(user).catch(() => null);
  // Pro/Business: a card to get their page on Google faster (hidden once the team has sent it).
  const gReq = googleListed(user) || (await googleFastEligibleSafe(user)) ? await db.indexRequest.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { status: true } }).catch(() => null) : null;
  // The first weeks: a checklist of the next steps, ticked off from what they've actually done.
  let startSteps: Step[] | null = null;
  const first = await db.link.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, select: { slug: true, createdAt: true, socials: true, instagram: true, tiktok: true, photos: { where: { kind: "photo" }, select: { name: true } } } });
  if (first && Date.now() - first.createdAt.getTime() < 30 * 864e5) {
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
    startSteps = [
      { key: "page", title: "Create your page", hint: "", done: true },
      { key: "photos", title: "Add photos of what you sell", hint: "Buyers trust what they can see.", done: first.photos.length > 0, href: "/dashboard/profile?guide=photos", cta: "Add photos" },
      { key: "names", title: "Name and price your products", hint: "Tap a photo in Profile to add its name and price.", done: first.photos.some((p) => p.name), href: "/dashboard/profile?guide=products", cta: "Add prices" },
      { key: "socials", title: "Add your Instagram or TikTok", hint: "Your page shows every social you add.", done: readSocials(first.socials, { instagram: first.instagram ?? undefined, tiktok: first.tiktok ?? undefined }).length > 0, href: "/dashboard/profile?guide=social", cta: "Add socials" },
      { key: "share", title: "Put your link in your bio and Status", hint: `Copy knotfy.com/${first.slug} and paste it in your Instagram, TikTok and WhatsApp bio.`, done: allChats > 0, copy: `${appUrl.replace(/^https?:\/\//, "")}/${first.slug}`, cta: "Copy link" },
    ];
  }
  // Just finished their page (and it went to Google / Featured by itself): celebrate once, here.
  const cele = await db.setting.findUnique({ where: { key: `celebrate:${user.id}` } }).catch(() => null);
  let party: { title: string; body: string } | null = null;
  try { party = cele ? JSON.parse(cele.value) : null; } catch {}
  const { googleFastEligible } = await import("@/lib/google-fast");
  const gState = gReq?.status === "waiting" ? "none" : gReq ? (gReq.status === "done" ? "done" : "pending") : (await googleFastEligible(user).catch(() => false)) ? "none" : null;
  const gMissing = gState === "none" ? (await (await import("@/lib/google-fast")).profileReadiness(links[0].id).catch(() => [])).filter((r) => !r.done) : [];

  const main = links[0];
  const conv = totals.handoffs ? (totals.sales / totals.handoffs) * 100 : 0;
  const maxRev = Math.max(1, ...channels.map((c) => c.revenue));
  const heatMax = Math.max(1, ...heat.flat());
  let peak = { d: 0, b: 0, n: 0 };
  heat.forEach((row, d) => row.forEach((n, b) => { if (n > peak.n) peak = { d, b, n }; }));
  const srcTotal = sources.reduce((a, s) => a + s.n, 0) || 1;
  const inAppShare = Math.round((sources.filter((s) => !["browser", "desktop"].includes(s.k)).reduce((a, s) => a + s.n, 0) / srcTotal) * 100);
  const chartData = series.map((s) => ({ date: s.date.toISOString(), revenue: s.revenue, handoffs: s.handoffs }));
  const hasActivity = totals.handoffs > 0 || totals.revenue > 0;
  const a = access(user);

  const steps = [
    { done: true, title: "Create your link", href: `/dashboard/links/${main.id}` },
    { done: withPhoto > 0, title: "Add a product photo to your link preview", href: `/dashboard/links/${main.id}#preview` },
    { done: allChats > 0, title: "Share your link and get your first chat", href: `/dashboard/links/${main.id}#channels` },
    { done: allSales > 0, title: "Log your first sale", href: "/dashboard/sales" },
    { done: links.some((l) => l.backupPhone), title: "Add a backup number (ban protection)", href: `/dashboard/links/${main.id}#settings` },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  // Ask for a review once they've really used it: 3+ days in, and some chats or a sale.
  const snoozed = !!jar.get("kn_review_snooze");
  const season = (await featureFor("seasonal", user).catch(() => false)) ? seasonFor() : null;
  const showReviewAsk = !hasReview && !snoozed && Date.now() - user.createdAt.getTime() > 3 * 864e5 && (allChats >= 5 || allSales >= 1);

  return (
    <div className="space-y-5">
      {/* Heading: Knotfy's liquid light, the seller's moment */}
      <section className="rise relative overflow-hidden rounded-[28px] px-5 pb-5 pt-5 text-white shadow-[0_28px_60px_-32px_rgba(4,40,22,.75)] sm:px-7 sm:pb-6 sm:pt-6">
        <LiquidLight season={season} fall={210} />
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13.5px] text-white/70">{greeting()}, {user.name.split(" ")[0]}</p>
            <SeasonChip season={season} />
          </div>
          <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.035em] text-white sm:text-[34px]">Here&apos;s your money</h1>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="flex h-8 items-center gap-2 rounded-full bg-white/10 px-3 text-[12.5px] font-medium text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)] backdrop-blur">
              <span className="relative flex h-2 w-2"><span className="ping-soft absolute inset-0 rounded-full bg-[#5ee39a]" /><span className="relative h-2 w-2 rounded-full bg-[#5ee39a]" /></span>
              {totals.handoffs} {totals.handoffs === 1 ? "chat" : "chats"} in the last 30 days
            </span>
            {a.state === "trial" && (
              <Link href="/dashboard/billing" className="flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[12.5px] font-semibold text-[#0b1a12] transition active:scale-95">
                Trial · {a.daysLeft} day{a.daysLeft === 1 ? "" : "s"} left
              </Link>
            )}
          </div>
        </div>
      </section>

      {startSteps && <GettingStarted steps={startSteps} />}
      {party && <Celebrate title={party.title} body={party.body} />}
      {gState && <GoogleFaster business={main.title} state={gState} missing={gMissing.map((r) => r.label)} guideKey={gMissing[0]?.key} popup={gState === "none" && !nudge && gReq?.status !== "waiting"} />}

      {/* Stats + chart */}
      <Card className="rise rise-2 overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4">
          <Stat label="Revenue logged" value={fmtMoney(totals.revenue, cur, totals.revenue >= 1e9)} extra={<><Delta now={totals.revenue} prev={prev.revenue} />{prev.revenue ? "vs last 30 days" : null}</>} />
          <Stat className="border-l border-black/[.06]" label="Chats" value={<CountUp value={totals.handoffs} />} extra={<Delta now={totals.handoffs} prev={prev.handoffs} />} />
          <Stat className="border-t border-black/[.06] sm:border-l sm:border-t-0" label="Sales" value={totals.sales} extra={totals.handoffs ? <span>{conv.toFixed(conv < 10 ? 1 : 0)}% of chats</span> : null} />
          <Stat className="border-l border-t border-black/[.06] sm:border-t-0" label="Average order" value={totals.sales ? fmtMoney(totals.revenue / totals.sales, cur, true) : "—"} extra={totals.handoffs && totals.revenue ? <span>{fmtMoney(totals.revenue / totals.handoffs, cur, true)} per chat</span> : null} />
        </div>
        <div className="border-t border-black/[.06] px-3 pb-3 pt-4 sm:px-5 sm:pb-5">
          {hasActivity ? <AreaChart data={chartData} symbol={sym} /> : (
            <div className="relative grid h-[170px] place-items-center overflow-hidden rounded-[14px] bg-[#fafaf8]">
              <svg aria-hidden viewBox="0 0 400 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full opacity-60"><path d="M0 100 C60 96 90 80 140 84 S230 60 280 58 360 30 400 26" fill="none" stroke="rgba(0,0,0,.09)" strokeWidth="2" strokeDasharray="4 6" /></svg>
              <div className="relative px-6 text-center">
                <p className="text-[14px] font-medium text-ink">Your chart fills in as buyers arrive</p>
                <p className="mt-1 text-[13px] text-muted">Share your link to get your first chat.</p>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Getting started */}
      {doneCount < steps.length && (
        <Card className="rise rise-3 overflow-hidden">
          <SectionHead title="Get set up" sub={`${doneCount} of ${steps.length} done`} action={
            <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-[#00c46a]" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
          } />
          <ul className="border-t border-black/[.06]">
            {steps.map((st) => (
              <li key={st.title} className="border-b border-black/[.05] last:border-0">
                <Link href={st.href} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-black/[.02] sm:px-6">
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${st.done ? "bg-[#00c46a] text-[#06140c]" : "shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.18)]"}`}>{st.done ? "✓" : ""}</span>
                  <span className={`flex-1 text-[14px] ${st.done ? "text-muted line-through decoration-black/20" : "text-ink"}`}>{st.title}</span>
                  {!st.done && <span className="text-[13px] text-muted">→</span>}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {nudge && !showReviewAsk && <UpgradeNudge data={nudge} />}
      {showReviewAsk && <ReviewPrompt name={user.name} business={user.businessName ?? links[0].title} />}

      {/* AI coach (streamed so a fresh AI run never blocks the dashboard) */}
      <Suspense fallback={<CoachSkeleton />}>
        <CoachSection user={user} currency={cur} sym={sym} opts={links.flatMap((l) => [
          { value: `${l.id}:`, label: `${links.length > 1 ? l.title + " · " : ""}Direct link` },
          ...l.channels.map((c) => ({ value: `${l.id}:${c.id}`, label: `${links.length > 1 ? l.title + " · " : ""}${c.name}` })),
        ])} />
      </Suspense>

      {/* Channels + live chats */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <SectionHead title="Where your money comes from" sub="Each place you post, ranked by revenue" action={
            <Link href={`/dashboard/links/${main.id}#channels`} className="whitespace-nowrap rounded-full bg-black/[.04] px-3 py-1.5 text-[12.5px] font-medium text-ink-2 transition hover:bg-black/[.07] hover:text-ink">+ Add place</Link>
          } />
          <ul className="border-t border-black/[.06]">
            {channels.map((c, i) => (
              <li key={c.id ?? c.linkId} className="flex items-center gap-3.5 border-b border-black/[.05] px-5 py-3.5 last:border-0 sm:px-6">
                <ChannelIcon k={c.key} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-ink">{c.name}</p>
                  <p className="truncate text-[12px] text-muted">{c.handoffs} chat{c.handoffs === 1 ? "" : "s"}{c.handoffs ? ` · ${Math.round((c.sales / c.handoffs) * 100)}% bought` : ""}</p>
                </div>
                <div className="w-[96px] text-right">
                  <p className="text-[14.5px] font-semibold tabular text-ink">{fmtMoney(c.revenue, cur, true)}</p>
                  <div className="ml-auto mt-1.5 h-1 w-full overflow-hidden rounded-full bg-black/[.06]"><div className="grow-x h-full rounded-full" style={{ width: `${c.revenue ? Math.max(4, (c.revenue / maxRev) * 100) : 0}%`, background: channelColor(c.key), animationDelay: `${i * 60}ms` }} /></div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="flex flex-col overflow-hidden">
          <SectionHead title="Latest chats" sub="People your links sent to WhatsApp" action={<Link href="/dashboard/sales" className="text-[12.5px] font-medium text-muted hover:text-ink">Sales →</Link>} />
          {recent.length === 0 ? (
            <div className="border-t border-black/[.06] px-6 py-10 text-center">
              <p className="text-[14px] font-medium text-ink">No chats yet</p>
              <p className="mx-auto mt-1 max-w-[240px] text-[13px] text-muted">When a buyer taps your link, they show up here instantly.</p>
            </div>
          ) : (
            <ul className="flex-1 border-t border-black/[.06] px-2 py-2">
              {recent.map((h, i) => (
                <li key={h.id} className={`flex items-center gap-3 rounded-[12px] px-3 py-2.5 ${i === 0 ? "slide-in" : ""}`}>
                  <ChannelIcon k={h.channel?.key ?? ""} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] text-ink">{h.channel?.name ?? "Direct link"} <span className="font-mono text-[12px] text-muted">{h.ref}</span></p>
                    <p className="text-[11.5px] text-muted">{ago(h.occurredAt)}{h.inApp ? ` · ${h.inApp} app` : h.device ? ` · ${h.device}` : ""}</p>
                  </div>
                  {h.sale
                    ? <span className="rounded-full bg-[#e9f9ef] px-2 py-0.5 text-[11.5px] font-semibold tabular text-[#05663a]">{fmtMoney(h.sale.amount, h.sale.currency, true)}</span>
                    : <span className="text-[11.5px] text-muted">chat</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Timing + devices: only once there's enough to read */}
      {totals.handoffs >= 10 && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_360px]">
          <Card className="overflow-hidden">
            <SectionHead title="When buyers message you" sub={peak.n ? <>Busiest around <b className="font-medium text-ink-2">{DAYS[peak.d]} {BLOCKS[peak.b]}</b>. Post an hour before.</> : undefined} />
            {/* Fits any phone width (no sideways scrolling that would steal the page's vertical swipe). */}
            <div className="px-4 pb-5 sm:px-6">
              <div className="grid grid-cols-[30px_repeat(8,minmax(0,1fr))] gap-[3px] sm:grid-cols-[34px_repeat(8,1fr)] sm:gap-1">
                <span />
                {BLOCKS.map((b) => <span key={b} className="truncate text-center text-[9.5px] text-muted sm:text-[10.5px]">{b}</span>)}
                {heat.map((row, d) => (
                  <div key={d} className="contents">
                    <span className="self-center text-[10.5px] text-muted sm:text-[11.5px]">{DAYS[d]}</span>
                    {row.map((n, b) => <span key={b} title={`${DAYS[d]} ${BLOCKS[b]}: ${n} chats`} className="h-6 rounded-[5px] sm:h-7 sm:rounded-[6px]" style={{ background: n ? `rgba(0,178,94,${0.1 + (n / heatMax) * 0.8})` : "rgba(0,0,0,.035)" }} />)}
                  </div>
                ))}
              </div>
            </div>
          </Card>
          <Card className="overflow-hidden">
            <SectionHead title="Where they tapped" sub={<><b className="font-medium text-ink-2">{inAppShare}%</b> tapped from inside a social app</>} />
            <div className="px-5 pb-5 sm:px-6">
              <div className="flex h-2 overflow-hidden rounded-full bg-black/[.05]">
                {sources.map((s) => <span key={s.k} className="h-full" style={{ width: `${(s.n / srcTotal) * 100}%`, background: (VIA[s.k] ?? VIA.browser).color }} />)}
              </div>
              <ul className="mt-4 space-y-2.5">
                {sources.map((s) => (
                  <li key={s.k} className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2 text-ink-2"><span className="h-2 w-2 rounded-full" style={{ background: (VIA[s.k] ?? VIA.browser).color }} />{(VIA[s.k] ?? { label: s.k }).label}</span>
                    <span className="tabular text-muted">{s.n} · {Math.round((s.n / srcTotal) * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
