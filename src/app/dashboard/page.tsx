import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getOverview, getRecentHandoffs } from "@/lib/stats";
import { fmtMoney } from "@/lib/money";
import { Badge, Card, LinkButton } from "@/components/ui";
import { ActivityChart } from "@/components/chart";
import { IconArrow, IconShield } from "@/components/icons";
import { setBackup } from "./actions";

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

export default async function Overview() {
  const user = await requireUser();
  const [{ links, series, channels, totals }, recent] = await Promise.all([getOverview(user.id), getRecentHandoffs(user.id, 8)]);
  const cur = user.currency;

  if (links.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <div className="mx-auto mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-ink text-signal">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        </div>
        <h1 className="font-display text-3xl font-semibold">Claim your first link</h1>
        <p className="mt-3 text-muted">One minute. You&apos;ll get a link and QR code that open your WhatsApp and tell you where every buyer came from.</p>
        <LinkButton href="/dashboard/links/new" size="lg" className="mt-8">Create my link <IconArrow /></LinkButton>
      </div>
    );
  }

  const onBackup = links.filter((l) => l.useBackup);
  const withBackup = links.filter((l) => l.backupPhone);
  const conv = totals.handoffs ? (totals.sales / totals.handoffs) * 100 : 0;
  const ranked = channels.filter((c) => c.handoffs >= 10).map((c) => ({ ...c, per100: c.revenue / c.handoffs }));
  ranked.sort((a, b) => b.per100 - a.per100);
  const best = ranked[0], worst = ranked[ranked.length - 1];
  const maxRev = Math.max(1, ...channels.map((c) => c.revenue));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{greeting()}, {user.name.split(" ")[0]}</p>
          <h1 className="font-display mt-1 text-[28px] font-semibold leading-tight sm:text-[32px]">Last 30 days</h1>
        </div>
        <Badge tone="neutral"><span className="pulse-dot h-1.5 w-1.5 rounded-full bg-brand" /> Live</Badge>
      </div>

      {onBackup.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/25 bg-warn-soft px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-warn"><IconShield /> <span><b>Ban switch is on.</b> {onBackup.length} link{onBackup.length > 1 ? "s are" : " is"} sending buyers to your backup number.</span></p>
          <form action={setBackup}><input type="hidden" name="on" value="0" /><button className="text-sm font-medium text-warn underline underline-offset-4">Switch back to main number</button></form>
        </div>
      ) : withBackup.length === 0 ? (
        <Link href={`/dashboard/links/${links[0].id}#settings`} className="group flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm transition hover:border-line-strong">
          <span className="flex items-center gap-2 text-ink-2"><IconShield className="text-muted" /> <span><b className="text-ink">Ban-proof your link.</b> Add a backup number so a WhatsApp ban doesn&apos;t cost you your customers.</span></span>
          <IconArrow className="shrink-0 text-muted transition group-hover:translate-x-0.5" />
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { k: "Revenue logged", v: fmtMoney(totals.revenue, cur, true), sub: `${totals.sales} sale${totals.sales === 1 ? "" : "s"}`, hero: true },
          { k: "WhatsApp handoffs", v: totals.handoffs.toLocaleString(), sub: "people sent to your chat" },
          { k: "Chat → sale", v: `${conv.toFixed(conv && conv < 10 ? 1 : 0)}%`, sub: "of handoffs became sales" },
          { k: "Revenue per chat", v: totals.handoffs ? fmtMoney(totals.revenue / totals.handoffs, cur, true) : "—", sub: "what each handoff is worth" },
        ].map((m) => (
          <Card key={m.k} className={`p-4 sm:p-5 ${m.hero ? "!border-ink !bg-ink text-white" : ""}`}>
            <p className={`text-[12.5px] ${m.hero ? "text-white/60" : "text-muted"}`}>{m.k}</p>
            <p className={`font-display mt-2 text-[26px] font-semibold tabular sm:text-[30px] ${m.hero ? "text-signal" : ""}`}>{m.v}</p>
            <p className={`mt-1 text-xs ${m.hero ? "text-white/50" : "text-muted"}`}>{m.sub}</p>
          </Card>
        ))}
      </div>

      {best && worst && best.id !== worst.id && best.per100 > 0 && (
        <div className="rounded-2xl bg-brand-soft px-5 py-4">
          <p className="text-[12px] font-medium uppercase tracking-wide text-brand">Insight from your data</p>
          <p className="mt-1 text-[15px] text-brand-ink">
            <b>{best.name}</b> earns {fmtMoney(best.per100, cur)} per chat{worst.per100 > 0 ? <>, which is <b>{(best.per100 / worst.per100).toFixed(1)}×</b> {worst.name}</> : <>. {worst.name} has sent {worst.handoffs} chats and no logged sales yet</>}. Put more of your posting time there.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">Activity</h2>
            <div className="flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-ink/20" /> Handoffs</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded bg-brand" /> Revenue</span>
            </div>
          </div>
          <ActivityChart data={series} currency={cur} />
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Recent chats</h2>
            <Link href="/dashboard/sales" className="text-[13px] text-muted hover:text-ink">All sales →</Link>
          </div>
          {recent.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No visits yet. Share your link and the first chat shows up here.</p>
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm"><code className="font-mono text-[12.5px] font-medium">{h.ref}</code><span className="truncate text-muted">{h.channel?.name ?? "Direct"}</span></p>
                    <p className="text-xs text-muted">{ago(h.occurredAt)}{h.inApp ? ` · via ${h.inApp} app` : h.device ? ` · ${h.device}` : ""}</p>
                  </div>
                  {h.sale ? <Badge tone="brand">{fmtMoney(h.sale.amount, h.sale.currency, true)}</Badge> : <Badge>Chat</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between p-5 pb-3">
          <h2 className="font-display text-lg font-semibold">Where your money comes from</h2>
          <Link href={`/dashboard/links/${links[0].id}#channels`} className="text-[13px] text-muted hover:text-ink">Add channel →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-y border-line bg-canvas/60 text-left text-[12px] text-muted">
                <th className="px-5 py-2.5 font-medium">Channel</th>
                <th className="px-3 py-2.5 text-right font-medium">Handoffs</th>
                <th className="px-3 py-2.5 text-right font-medium">Sales</th>
                <th className="px-3 py-2.5 text-right font-medium">Conv.</th>
                <th className="w-[34%] px-5 py-2.5 font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {channels.map((c) => (
                <tr key={c.id ?? c.linkId} className="hover:bg-canvas/50">
                  <td className="px-5 py-3">
                    <div className="font-medium">{c.name}</div>
                    <div className="font-mono text-[11.5px] text-muted">/{c.slug}{c.key && `/${c.key}`} · {c.prefix}-</div>
                  </td>
                  <td className="px-3 py-3 text-right tabular">{c.handoffs}</td>
                  <td className="px-3 py-3 text-right tabular">{c.sales}</td>
                  <td className="px-3 py-3 text-right tabular text-muted">{c.handoffs ? `${Math.round((c.sales / c.handoffs) * 100)}%` : "—"}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-sunken"><div className="h-full rounded-full bg-brand" style={{ width: `${(c.revenue / maxRev) * 100}%` }} /></div>
                      <span className="w-20 text-right font-medium tabular">{fmtMoney(c.revenue, cur, true)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-5 py-3 text-xs text-muted">Handoffs are people we sent to your WhatsApp. Sales count only once you log them, so these numbers are only as complete as your logging.</p>
      </Card>
    </div>
  );
}
