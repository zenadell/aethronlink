import { requireUser } from "@/lib/auth";
import { buildReport, reportText } from "@/lib/report";
import { fmtMoney } from "@/lib/money";
import { waWeb } from "@/lib/whatsapp";
import { Card, btn } from "@/components/ui";
import { CopyButton } from "@/components/copy";
import { setWeeklyReport } from "../actions";
import { limitsFor } from "@/lib/plans";
import Link from "next/link";

export const metadata = { title: "Weekly report · AethronLink" };

function Delta({ d, light = false }: { d: number | null; light?: boolean }) {
  if (d === null) return <span className="text-muted">new</span>;
  const up = d >= 0;
  return <span className={up ? (light ? "text-signal" : "text-brand") : "text-danger"}>{up ? "↑" : "↓"} {Math.abs(d)}%</span>;
}

export default async function ReportPage() {
  const user = await requireUser();
  const r = await buildReport(user.id);
  const c = user.currency;
  const lim = limitsFor(user);
  const insights = lim.allInsights ? r.insights : r.insights.slice(0, 1);
  const hidden = r.insights.length - insights.length;
  const text = reportText(r);
  const maxR = Math.max(1, ...r.daily.map((d) => d.revenue));
  const maxCh = Math.max(1, ...r.channels.map((x) => x.revenue));
  const fmtD = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short" });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{fmtD(r.start)} – {fmtD(r.end)}</p>
          <h1 className="font-display mt-1 text-[28px] font-semibold sm:text-[32px]">Weekly money report</h1>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {r.primaryPhone && <a href={waWeb(r.primaryPhone, text)} target="_blank" className={btn("primary", "md")}>Send to my WhatsApp</a>}
          <CopyButton text={text} label="Copy summary" className="!h-10 !px-4" />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="ring-gradient noise relative overflow-hidden rounded-[26px] bg-gradient-to-b from-[#0f1a16] to-[#0a0f0d] p-6 shadow-[0_40px_100px_-50px_rgba(52,211,153,.6)] sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand/20 blur-[90px]" />
          <div className="relative">
            <p className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">Revenue this week</p>
            <p className="font-display text-money glow-text mt-3 text-[48px] font-semibold leading-none tabular sm:text-[60px]">{fmtMoney(r.totals.revenue, c)}</p>
            <p className="mt-3 text-sm text-muted"><Delta d={r.delta.revenue} light /> vs last week ({fmtMoney(r.prev.revenue, c, true)})</p>
            <div className="mt-8 flex h-24 items-end gap-2">
              {r.daily.map((d) => (
                <div key={d.date.toISOString()} className="flex flex-1 flex-col items-center gap-2">
                  <div className={`w-full rounded-md ${r.bestDay && d.date === r.bestDay.date ? "bg-gradient-to-t from-brand to-signal shadow-[0_0_20px_rgba(212,242,90,.5)]" : "bg-white/[.12]"}`} style={{ height: `${Math.max(4, (d.revenue / maxR) * 80)}px` }} title={fmtMoney(d.revenue, c)} />
                  <span className="font-mono text-[11px] text-faint">{d.date.toLocaleDateString("en", { weekday: "narrow" })}</span>
                </div>
              ))}
            </div>
            {r.bestDay && <p className="mt-4 text-[13px] text-muted">Best day: <b className="text-ink">{r.bestDay.date.toLocaleDateString("en", { weekday: "long" })}</b> · {fmtMoney(r.bestDay.revenue, c)}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {[
            ["Sales", r.totals.sales.toLocaleString(), r.delta.sales],
            ["Chats", r.totals.chats.toLocaleString(), r.delta.chats],
            ["Chat → sale", r.totals.chats ? `${Math.round((r.totals.sales / r.totals.chats) * 100)}%` : "—", null],
            ["Avg. order", r.totals.sales ? fmtMoney(r.totals.revenue / r.totals.sales, c, true) : "—", null],
          ].map(([k, v, d]) => (
            <Card key={k as string} className="flex flex-col justify-between p-5">
              <p className="text-[12.5px] text-muted">{k}</p>
              <div>
                <p className="font-display mt-3 text-[28px] font-semibold tabular">{v}</p>
                {d !== null && <p className="text-xs"><Delta d={d as number} /></p>}
              </div>
            </Card>
          ))}
        </div>
      </div>

      {r.insights.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {insights.map((i) => (
            <div key={i.title} className={`rounded-2xl p-5 ${i.tone === "good" ? "bg-brand-soft" : i.tone === "warn" ? "bg-warn-soft" : "border border-line bg-surface"}`}>
              <p className={`font-medium ${i.tone === "good" ? "text-brand-ink" : i.tone === "warn" ? "text-warn" : "text-ink"}`}>{i.title}</p>
              <p className="mt-1 text-[14.5px] leading-relaxed text-ink-2">{i.body}</p>
            </div>
          ))}
          {hidden > 0 && (
            <Link href="/dashboard/billing" className="group flex flex-col justify-center rounded-2xl border border-dashed border-line-strong p-5 transition hover:border-ink">
              <p className="font-medium">{hidden} more insight{hidden > 1 ? "s" : ""} this week</p>
              <p className="mt-1 text-[14.5px] text-muted">Seller shows every insight and emails this report each Monday. <span className="font-medium text-ink group-hover:underline">Upgrade →</span></p>
            </Link>
          )}
        </div>
      )}

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold">Where the money came from</h2>
        {r.channels.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No activity in the last two weeks yet.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {r.channels.map((ch) => {
              const d = ch.prevRevenue ? Math.round(((ch.revenue - ch.prevRevenue) / ch.prevRevenue) * 100) : ch.revenue ? null : 0;
              return (
                <li key={ch.key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium">{ch.name}</span>
                    <span className="flex items-baseline gap-3 tabular">
                      <span className="text-muted">{ch.chats} chats · {ch.sales} sales</span>
                      <span className="w-20 text-right font-semibold">{fmtMoney(ch.revenue, c, true)}</span>
                      <span className="w-12 text-right text-xs"><Delta d={d} /></span>
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-sunken"><div className="h-full rounded-full bg-brand" style={{ width: `${(ch.revenue / maxCh) * 100}%` }} /></div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-5">
        <div>
          <p className="font-medium">Email me this every Monday {!lim.weeklyEmail && <span className="ml-1 rounded-full bg-signal text-canvas px-2 py-0.5 text-[11px] font-semibold">Seller</span>}</p>
          <p className="text-sm text-muted">Sent to {user.email}. {lim.weeklyEmail ? (user.weeklyReport ? "On." : "Off.") : "Included with Seller."} <a href="/dashboard/report/email" target="_blank" className="underline underline-offset-4 hover:text-ink">Preview email</a></p>
        </div>
        {lim.weeklyEmail ? (
          <form action={setWeeklyReport}>
            <input type="hidden" name="on" value={user.weeklyReport ? "0" : "1"} />
            <button className={btn(user.weeklyReport ? "secondary" : "primary")}>{user.weeklyReport ? "Turn off" : "Turn on"}</button>
          </form>
        ) : <Link href="/dashboard/billing" className={btn("primary")}>Upgrade</Link>}
      </div>
    </div>
  );
}
