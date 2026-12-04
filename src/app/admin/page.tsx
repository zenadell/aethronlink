import Link from "next/link";
import { db } from "@/lib/db";
import { overview } from "@/lib/admin/stats";
import { Delta, Funnel, Kpi, NigeriaMap, SourceBars, TrendChart, naira, sourceLabel } from "@/components/admin/viz";

export const dynamic = "force-dynamic";
const RANGES = [7, 30, 90];

function ago(d: Date) {
  const s = (Date.now() - d.getTime()) / 1000;
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`;
}

export default async function AdminOverview({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const days = RANGES.includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const [o, recentUsers, recentPays, recentBoosts] = await Promise.all([
    overview(days),
    db.user.findMany({ orderBy: { createdAt: "desc" }, take: 6, select: { id: true, name: true, createdAt: true, signupSource: true, signupCity: true } }),
    db.payment.findMany({ orderBy: { paidAt: "desc" }, take: 5, include: { user: { select: { id: true, name: true } } } }),
    db.boost.findMany({ where: { paidAt: { not: null } }, orderBy: { paidAt: "desc" }, take: 4, include: { user: { select: { id: true, name: true } } } }),
  ]);
  const k = o.kpis;
  const conv = k.trialEnded ? Math.round((k.trialConverted / k.trialEnded) * 100) : 0;
  const feed = [
    ...recentUsers.map((u) => ({ at: u.createdAt, text: <><b>{u.name}</b> signed up{u.signupSource ? ` from ${sourceLabel(u.signupSource)}` : ""}{u.signupCity ? ` · ${u.signupCity}` : ""}</>, href: `/admin/users/${u.id}`, dot: "#0a84ff" })),
    ...recentPays.map((p) => ({ at: p.paidAt, text: <><b>{p.user.name}</b> paid {naira(p.amount)} · {p.interval}</>, href: `/admin/users/${p.user.id}`, dot: "#0a9f5c" })),
    ...recentBoosts.map((b) => ({ at: b.paidAt!, text: <><b>{b.user.name}</b> bought a {naira(b.total)} Boost</>, href: `/admin/boosts`, dot: "#7b61ff" })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 10);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[14px] text-muted">{new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Business overview</h1>
        </div>
        <div className="inline-flex rounded-full bg-white p-1 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
          {RANGES.map((r) => <Link key={r} href={`?days=${r}`} className={`rounded-full px-3.5 py-1.5 text-[13px] ${days === r ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}>{r} days</Link>)}
        </div>
      </div>

      {/* For Tim: what to say when someone asks "what is Knotfy?" */}
      <details className="group rounded-[22px] bg-[#0b1a12] text-white shadow-[0_18px_50px_-30px_rgba(0,0,0,.6)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-[11.5px] font-semibold uppercase tracking-[.16em] text-[#5ee39a]">When someone asks what Knotfy is</span>
            <span className="mt-1 block text-[15.5px] font-medium leading-snug">“Knotfy gives WhatsApp sellers one link that shows buyers everything they sell, and tells the seller which post brought each sale.”</span>
          </span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-white/60 transition group-open:rotate-180" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
        </summary>
        <div className="space-y-3.5 border-t border-white/10 px-5 pb-5 pt-4 text-[14px] leading-relaxed text-white/80">
          <p><b className="text-white">If they ask how:</b> You sell on WhatsApp, Instagram or TikTok. Instead of sending the same photos and prices again and again, you put one Knotfy link in your bio. Buyers tap it and see your products with prices, your delivery and payment details, reviews from your buyers and all your social pages, then one button messages you on WhatsApp, already knowing what they want.</p>
          <p><b className="text-white">To a seller:</b> Every post and channel gets its own link, so Knotfy shows which one brought each chat and each sale. You see what actually makes you money. Sellers with a steady record get a verified badge, so buyers trust you before they pay.</p>
          <p><b className="text-white">To an investor:</b> Knotfy is a storefront and sales tracker for the millions of people who sell through WhatsApp. Built in Nigeria, for sellers anywhere.</p>
          <p className="text-white/55"><b className="text-white/80">Don’t say</b> that Knotfy chats with buyers or is an “agent”: the seller does the talking. And don’t call it “just a link-in-bio”: it’s the seller’s full page, and it shows them where their sales come from.</p>
        </div>
      </details>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Monthly recurring revenue" value={naira(k.mrr, true)} tone="#067a46" sub={`${k.pro} paying Pro accounts`} />
        <Kpi label={`Revenue · ${days}d`} value={naira(k.revenue + k.boostRev, true)} delta={<Delta now={k.revenue + k.boostRev} prev={k.revenuePrev} />} sub={`Plans ${naira(k.revenue, true)} · Boosts ${naira(k.boostRev, true)}`} />
        <Kpi label={`Signups · ${days}d`} value={String(k.signups)} delta={<Delta now={k.signups} prev={k.signupsPrev} />} sub={`${k.totalUsers} accounts in total`} />
        <Kpi label="Trial → paid" value={`${conv}%`} tone={conv >= 20 ? "#067a46" : "#c76a00"} sub={`${k.trialConverted} of ${k.trialEnded} trials that ended`} />
        <Kpi label="On trial now" value={String(k.trials)} sub={`${k.grace} in grace · ${k.paused} paused`} />
        <Kpi label={`Buyer chats · ${days}d`} value={k.chats30.toLocaleString()} delta={<Delta now={k.chats30} prev={k.chatsPrev} />} sub={`across ${k.links} links`} />
        <Kpi label={`Sales logged · ${days}d`} value={String(k.sales30)} sub={`${naira(k.gmv30, true)} our sellers earned`} />
        <Kpi label="Suspended" value={String(k.suspended)} tone={k.suspended ? "#d92d20" : "#1d1d1f"} sub={<Link href="/admin/moderation" className="text-brand">Moderation →</Link>} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <div className="flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Signups per day</h2><span className="text-[13px] text-muted">{k.signups} in {days} days</span></div>
          <div className="mt-4"><TrendChart data={o.series} field="signups" color="#0a84ff" /></div>
        </section>
        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <div className="flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Revenue per day</h2><span className="text-[13px] text-muted">{naira(k.revenue + k.boostRev)}</span></div>
          <div className="mt-4"><TrendChart data={o.series} field="revenue" color="#0a9f5c" format={(n) => naira(n, true)} /></div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr_1fr]">
        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <div className="flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Where signups are</h2><span className="text-[13px] text-muted">{days} days</span></div>
          <div className="grid-cols-1 mt-3 grid gap-5 md:grid-cols-[1.3fr_1fr]">
            <NigeriaMap cities={o.cities} />
            <div>
              <p className="mb-2 text-[12.5px] font-medium text-muted">Top cities</p>
              <ul className="divide-y divide-line">
                {o.cities.slice(0, 9).map((c, i) => (
                  <li key={c.name} className="flex items-center justify-between py-2 text-[13.5px]"><span><span className="mr-2 text-faint tabular">{i + 1}</span>{c.name}{c.country && c.country !== "NG" ? ` · ${c.country}` : ""}</span><b className="tabular">{c.n}</b></li>
                ))}
                {!o.cities.length && <li className="py-6 text-center text-[13px] text-muted">No location data yet. It fills in from live signups.</li>}
              </ul>
            </div>
          </div>
        </section>
        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <div className="flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Where signups came from</h2><span className="text-[13px] text-muted">{days} days</span></div>
          <div className="mt-5"><SourceBars sources={o.sources} /></div>
          <p className="mt-4 text-[11.5px] text-faint">Tip: share <b>/?src=status</b> on WhatsApp Status and <b>/?src=ig</b> in bios so every post is counted.</p>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_1fr]">
        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold">Activation funnel</h2>
          <p className="mb-4 text-[13px] text-muted">People who signed up in the last {days} days</p>
          <Funnel steps={o.funnel} />
        </section>
        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <h2 className="mb-3 text-[17px] font-semibold">Latest activity</h2>
          <ul className="space-y-1">
            {feed.map((f, i) => (
              <li key={i}><Link href={f.href} className="flex items-center gap-3 rounded-xl px-2 py-2 text-[13.5px] text-ink-2 hover:bg-black/[.03]"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: f.dot }} /><span className="min-w-0 flex-1 truncate">{f.text}</span><span className="text-[12px] text-faint">{ago(f.at)}</span></Link></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
