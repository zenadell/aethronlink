import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getOverview, getRecentHandoffs } from "@/lib/stats";
import { fmtMoney } from "@/lib/money";
import { Card, LinkButton } from "@/components/ui";
import { AreaChart } from "@/components/dash/area-chart";
import { Delta, Ring, Sparkline } from "@/components/dash/viz";
import { ChannelIcon, channelColor } from "@/components/channel-icon";
import { CountUp } from "@/components/motion";
import { IconArrow } from "@/components/icons";

export const metadata = { title: "Overview · AethronLink" };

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
  facebook: { label: "Facebook app", color: "#6f9bff" }, x: { label: "X app", color: "#eef4f1" },
  browser: { label: "Phone browser", color: "#34d399" }, desktop: { label: "Desktop", color: "#8b7bff" },
};
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BLOCKS = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"];

export default async function Overview() {
  const user = await requireUser();
  const [{ links, series, channels, totals, prev, heat, sources }, recent] = await Promise.all([getOverview(user.id), getRecentHandoffs(user.id, 9)]);
  const cur = user.currency;
  const sym = fmtMoney(0, cur).replace(/[\d.,\s]/g, "");

  if (links.length === 0) {
    return (
      <div className="relative mx-auto max-w-xl py-20 text-center">
        <div className="relative mx-auto mb-8 grid h-20 w-20 place-items-center">
          <span className="ping-soft absolute inset-0 rounded-3xl border border-brand/50" />
          <div className="grid h-full w-full place-items-center rounded-3xl bg-gradient-to-br from-signal to-brand text-canvas shadow-[0_0_60px_-10px_rgba(52,211,153,.7)]">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </div>
        </div>
        <h1 className="font-display text-[40px] font-semibold leading-tight"><span className="text-gradient">Claim your first link</span></h1>
        <p className="mt-4 text-ink-2">One minute. You&apos;ll get a link and QR code that open your WhatsApp and tell you where every buyer came from.</p>
        <LinkButton href="/dashboard/links/new" variant="signal" size="lg" className="mt-9">Create my link <IconArrow /></LinkButton>
      </div>
    );
  }

  const conv = totals.handoffs ? (totals.sales / totals.handoffs) * 100 : 0;
  const perChat = totals.handoffs ? totals.revenue / totals.handoffs : 0;
  const ranked = channels.filter((c) => c.handoffs >= 10).map((c) => ({ ...c, per: c.revenue / c.handoffs })).sort((a, b) => b.per - a.per);
  const best = ranked[0], worst = ranked[ranked.length - 1];
  const maxRev = Math.max(1, ...channels.map((c) => c.revenue));
  const heatMax = Math.max(1, ...heat.flat());
  let peak = { d: 0, b: 0, n: 0 };
  heat.forEach((row, d) => row.forEach((n, b) => { if (n > peak.n) peak = { d, b, n }; }));
  const srcTotal = sources.reduce((a, s) => a + s.n, 0) || 1;
  const inAppShare = Math.round((sources.filter((s) => !["browser", "desktop"].includes(s.k)).reduce((a, s) => a + s.n, 0) / srcTotal) * 100);
  const chartData = series.map((s) => ({ date: s.date.toISOString(), revenue: s.revenue, handoffs: s.handoffs }));

  return (
    <div className="space-y-5">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="rise">
          <p className="text-[14px] text-muted">{greeting()}, {user.name.split(" ")[0]}</p>
          <h1 className="font-display mt-1.5 text-[34px] font-semibold leading-none sm:text-[42px]"><span className="text-gradient">Here&apos;s your money.</span></h1>
        </div>
        <div className="rise rise-2 flex items-center gap-2 rounded-full border border-line bg-white/[.03] px-3.5 py-1.5 font-mono text-[11.5px] text-muted">
          <span className="relative flex h-1.5 w-1.5"><span className="ping-soft absolute inset-0 rounded-full bg-brand" /><span className="relative h-1.5 w-1.5 rounded-full bg-brand" /></span>
          LIVE · LAST 30 DAYS
        </div>
      </div>

      {/* Hero row */}
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="rise rise-2 ring-gradient noise relative overflow-hidden rounded-[26px] bg-gradient-to-b from-[#0f1a16] to-[#0a0f0d] p-5 shadow-[0_40px_100px_-50px_rgba(52,211,153,.6)] sm:p-7">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand/20 blur-[90px]" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">Revenue logged</p>
              <p className="font-display text-money glow-text mt-3 text-[52px] font-semibold leading-none sm:text-[68px]">
                <CountUp value={totals.revenue / 100} prefix={sym} />
              </p>
              <div className="mt-3 flex items-center gap-2 text-[13px] text-muted"><Delta now={totals.revenue} prev={prev.revenue} /> vs previous 30 days</div>
            </div>
            <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-right">
              <p className="font-mono text-[10.5px] uppercase tracking-[.14em] text-faint">Sales</p>
              <p className="font-mono text-[10.5px] uppercase tracking-[.14em] text-faint">Avg order</p>
              <p className="font-display text-2xl font-semibold tabular text-ink">{totals.sales}</p>
              <p className="font-display text-2xl font-semibold tabular text-ink">{fmtMoney(totals.sales ? totals.revenue / totals.sales : 0, cur, true)}</p>
            </div>
          </div>
          <div className="relative mt-6"><AreaChart data={chartData} symbol={sym} /></div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
          <Card className="rise rise-3 p-5">
            <div className="flex items-center gap-5">
            <Ring value={conv} label={`${conv.toFixed(conv < 10 ? 1 : 0)}%`} />
            <div className="min-w-0">
              <p className="font-mono text-[10.5px] uppercase tracking-[.14em] text-faint">Conversion</p>
              <p className="mt-2 text-[14px] leading-snug text-ink-2"><b className="text-ink">{totals.sales}</b> of <b className="text-ink">{totals.handoffs}</b> chats turned into a logged sale.</p>
              <div className="mt-2"><Delta now={totals.handoffs ? totals.sales / totals.handoffs : 0} prev={prev.handoffs ? prev.sales / prev.handoffs : 0} /></div>
            </div>
            </div>
            <div className="mt-5 space-y-2.5 border-t border-line pt-4">
              {[["Chats", totals.handoffs, "#8b7bff"], ["Sales", totals.sales, "#34d399"]].map(([l, n, c]) => (
                <div key={l as string} className="grid grid-cols-[48px_1fr_44px] items-center gap-3 text-[12.5px]">
                  <span className="text-muted">{l}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-white/[.05]"><div className="grow-x h-full rounded-full" style={{ width: `${Math.max(3, ((n as number) / Math.max(1, totals.handoffs)) * 100)}%`, background: c as string, boxShadow: `0 0 12px ${c}` }} /></div>
                  <span className="text-right tabular text-ink">{n as number}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="rise rise-4 p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[.14em] text-faint">WhatsApp handoffs</p>
                <p className="font-display mt-2 text-[34px] font-semibold leading-none tabular text-ink"><CountUp value={totals.handoffs} /></p>
              </div>
              <Delta now={totals.handoffs} prev={prev.handoffs} />
            </div>
            <Sparkline values={series.map((s) => s.handoffs)} color="#8b7bff" className="mt-3" />
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[13px]">
              <span className="text-muted">Each chat is worth</span>
              <span className="font-semibold tabular text-brand">{fmtMoney(perChat, cur)}</span>
            </div>
          </Card>
        </div>
      </div>

      {/* Insight */}
      {best && worst && best.id !== worst.id && best.per > 0 && (
        <div className="rise rise-4 relative overflow-hidden rounded-[22px] border border-signal/20 bg-gradient-to-r from-signal/[.09] via-brand/[.06] to-transparent p-5 sm:p-6">
          <div className="pointer-events-none absolute -left-10 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-signal/20 blur-[60px]" />
          <div className="relative flex flex-wrap items-center gap-5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-signal text-canvas shadow-[0_0_30px_-4px_rgba(212,242,90,.7)]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 5.6L19.5 9l-5.7 1.5L12 16l-1.8-5.5L4.5 9l5.7-1.4zM19 15l.9 2.6 2.6.9-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9z" /></svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10.5px] uppercase tracking-[.16em] text-signal">Insight from your data</p>
              <p className="mt-1 text-[16px] leading-snug text-ink">
                <b>{best.name}</b> earns <b className="text-money">{fmtMoney(best.per, cur)}</b> per chat{worst.per > 0 ? <>, which is <b className="text-signal">{(best.per / worst.per).toFixed(1)}×</b> {worst.name}</> : <>. {worst.name} sent {worst.handoffs} chats and no logged sales</>}. Post there first.
              </p>
            </div>
            <Link href="/dashboard/report" className="text-[13px] font-medium text-ink-2 hover:text-ink">Full report →</Link>
          </div>
        </div>
      )}

      {/* Channels + live feed */}
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between p-5 pb-4 sm:px-6">
            <div>
              <h2 className="font-display text-[19px] font-semibold text-ink">Where your money comes from</h2>
              <p className="mt-0.5 text-[13px] text-muted">Ranked by revenue logged</p>
            </div>
            <Link href={`/dashboard/links/${links[0].id}#channels`} className="rounded-full border border-line px-3 py-1.5 text-[12.5px] text-ink-2 transition hover:border-line-strong hover:text-ink">+ Channel</Link>
          </div>
          <ul className="divide-y divide-line border-t border-line">
            {channels.map((c, i) => {
              const col = channelColor(c.key);
              return (
                <li key={c.id ?? c.linkId} className="group relative grid grid-cols-[auto_1fr_auto] items-center gap-4 px-5 py-4 transition hover:bg-white/[.02] sm:grid-cols-[28px_auto_1fr_80px_80px_150px] sm:px-6">
                  <span className="hidden font-mono text-[12px] text-faint sm:block">{String(i + 1).padStart(2, "0")}</span>
                  <ChannelIcon k={c.key} size={36} />
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-medium text-ink">{c.name}</p>
                    <p className="truncate font-mono text-[11.5px] text-faint">/{c.slug}{c.key && `/${c.key}`}</p>
                  </div>
                  <div className="hidden text-right sm:block"><p className="tabular text-[14px] text-ink">{c.handoffs}</p><p className="text-[11px] text-faint">chats</p></div>
                  <div className="hidden text-right sm:block"><p className="tabular text-[14px] text-ink">{c.handoffs ? Math.round((c.sales / c.handoffs) * 100) : 0}%</p><p className="text-[11px] text-faint">conv.</p></div>
                  <div className="text-right">
                    <p className="font-display text-[16px] font-semibold tabular text-ink">{fmtMoney(c.revenue, cur, true)}</p>
                    <div className="mt-1.5 h-1.5 w-full min-w-[90px] overflow-hidden rounded-full bg-white/[.06]">
                      <div className="grow-x h-full rounded-full" style={{ width: `${Math.max(2, (c.revenue / maxRev) * 100)}%`, background: `linear-gradient(90deg, ${col}66, ${col})`, boxShadow: `0 0 12px ${col}99`, animationDelay: `${i * 70}ms` }} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="border-t border-line px-6 py-3.5 text-[12px] text-faint">Handoffs are people sent to your WhatsApp. Revenue only counts sales you&apos;ve logged.</p>
        </Card>

        <Card className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between p-5 pb-4">
            <h2 className="font-display flex items-center gap-2.5 text-[19px] font-semibold text-ink">
              <span className="relative flex h-2 w-2"><span className="ping-soft absolute inset-0 rounded-full bg-brand" /><span className="relative h-2 w-2 rounded-full bg-brand" /></span>Live chats
            </h2>
            <Link href="/dashboard/sales" className="text-[12.5px] text-muted hover:text-ink">Sales →</Link>
          </div>
          {recent.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-muted">No visits yet. Share your link and the first chat appears here.</p>
          ) : (
            <ul className="flex-1 space-y-1 px-3 pb-3">
              {recent.map((h, i) => (
                <li key={h.id} className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition hover:bg-white/[.03] ${i === 0 ? "slide-in" : ""}`}>
                  <ChannelIcon k={h.channel?.key ?? ""} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[13.5px]"><code className="font-mono text-[12.5px] font-medium text-ink">{h.ref}</code><span className="truncate text-muted">{h.channel?.name ?? "Direct"}</span></p>
                    <p className="text-[11.5px] text-faint">{ago(h.occurredAt)}{h.inApp ? ` · ${h.inApp} app` : h.device ? ` · ${h.device}` : ""}</p>
                  </div>
                  {h.sale
                    ? <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11.5px] font-semibold tabular text-brand ring-1 ring-inset ring-brand/25">{fmtMoney(h.sale.amount, h.sale.currency, true)}</span>
                    : <span className="rounded-full bg-white/[.05] px-2 py-0.5 text-[11.5px] text-muted">chat</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Heatmap + sources */}
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-[19px] font-semibold text-ink">When buyers message you</h2>
              <p className="mt-0.5 text-[13px] text-muted">{peak.n ? <>Busiest: <b className="text-ink-2">{DAYS[peak.d]} around {BLOCKS[peak.b]}</b>. Post an hour before.</> : "Patterns appear once chats come in."}</p>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10.5px] text-faint">less{[.08, .25, .45, .7, 1].map((o) => <span key={o} className="h-3 w-3 rounded-[3px]" style={{ background: `rgba(52,211,153,${o})` }} />)}more</div>
          </div>
          <div className="mt-6 overflow-x-auto">
            <div className="grid min-w-[440px] grid-cols-[36px_repeat(8,1fr)] gap-1.5">
              <span />
              {BLOCKS.map((b) => <span key={b} className="text-center font-mono text-[10px] text-faint">{b}</span>)}
              {heat.map((row, d) => (
                <div key={d} className="contents">
                  <span className="self-center font-mono text-[10.5px] text-muted">{DAYS[d]}</span>
                  {row.map((n, b) => {
                    const o = n / heatMax;
                    return <span key={b} title={`${DAYS[d]} ${BLOCKS[b]}: ${n} chats`} className="h-8 rounded-[7px] ring-1 ring-inset ring-white/[.04] transition hover:ring-white/30"
                      style={{ background: n ? `rgba(52,211,153,${0.08 + o * 0.85})` : "rgba(255,255,255,.025)", boxShadow: o > 0.8 ? "0 0 18px rgba(52,211,153,.5)" : undefined }} />;
                  })}
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-[19px] font-semibold text-ink">Where they tapped</h2>
          <p className="mt-0.5 text-[13px] text-muted"><b className="text-ink-2">{inAppShare}%</b> came from inside social apps, where plain links often fail.</p>
          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-white/[.05]">
            {sources.map((s) => <span key={s.k} className="grow-x h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(s.n / srcTotal) * 100}%`, background: (VIA[s.k] ?? VIA.browser).color, boxShadow: `0 0 14px ${(VIA[s.k] ?? VIA.browser).color}88` }} />)}
          </div>
          <ul className="mt-5 space-y-3">
            {sources.map((s) => (
              <li key={s.k} className="flex items-center justify-between text-[13.5px]">
                <span className="flex items-center gap-2.5 text-ink-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: (VIA[s.k] ?? VIA.browser).color }} />{(VIA[s.k] ?? { label: s.k }).label}</span>
                <span className="tabular text-muted"><b className="font-medium text-ink">{s.n}</b> · {Math.round((s.n / srcTotal) * 100)}%</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-xl border border-brand/20 bg-brand-soft px-3 py-2.5 text-[12.5px] text-brand-ink">Taps from inside apps get our app-opener instead of a plain link.</p>
        </Card>
      </div>
    </div>
  );
}
