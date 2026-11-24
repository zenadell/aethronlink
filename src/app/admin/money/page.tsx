import Link from "next/link";
import { db } from "@/lib/db";
import { access } from "@/lib/plans";
import { overview, intervalLabel } from "@/lib/admin/stats";
import { Kpi, TrendChart, naira } from "@/components/admin/viz";

export const dynamic = "force-dynamic";
const fmt = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

export default async function Money() {
  const [o, payments, boosts, users, failed, totals] = await Promise.all([
    overview(90),
    db.payment.findMany({ orderBy: { paidAt: "desc" }, take: 100, include: { user: { select: { id: true, name: true, businessName: true } } } }),
    db.boost.findMany({ where: { paidAt: { not: null } }, orderBy: { paidAt: "desc" }, take: 30, include: { user: { select: { id: true, name: true } } } }),
    db.user.findMany({ where: { plan: "seller" }, select: { plan: true, planExpiresAt: true, planInterval: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, autoRenew: true } }),
    db.user.findMany({ where: { renewalFailedAt: { not: null } }, select: { id: true, name: true, email: true, renewalFailedAt: true } }),
    Promise.all([db.payment.aggregate({ _sum: { amount: true } }), db.boost.aggregate({ where: { paidAt: { not: null }, status: { not: "rejected" } }, _sum: { total: true, adSpend: true } })]),
  ]);
  const active = users.filter((u) => access(u).state === "pro");
  const byInterval = ["weekly", "monthly", "annually"].map((i) => ({ i, n: active.filter((u) => (u.planInterval ?? "monthly") === i).length, auto: active.filter((u) => (u.planInterval ?? "monthly") === i && u.autoRenew).length }));
  const boostMargin = (totals[1]._sum.total ?? 0) - (totals[1]._sum.adSpend ?? 0);

  return (
    <div className="space-y-5">
      <h1 className="text-[34px] font-semibold leading-none tracking-[-0.04em]">Money</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="MRR" value={naira(o.kpis.mrr, true)} tone="#067a46" sub={`ARR ${naira(o.kpis.mrr * 12, true)}`} />
        <Kpi label="Revenue · 90 days" value={naira(o.kpis.revenue + o.kpis.boostRev, true)} sub={`Plans ${naira(o.kpis.revenue, true)} · Boosts ${naira(o.kpis.boostRev, true)}`} />
        <Kpi label="All-time plan revenue" value={naira(totals[0]._sum.amount ?? 0, true)} />
        <Kpi label="Boost margin (all time)" value={naira(boostMargin, true)} sub={`of ${naira(totals[1]._sum.total ?? 0, true)} boost sales`} />
      </div>
      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Revenue per day · 90 days</h2>
        <div className="mt-4"><TrendChart data={o.series} field="revenue" color="#0a9f5c" format={(n) => naira(n, true)} height={200} /></div>
      </section>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_1.4fr]">
        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold">Active Pro by plan</h2>
          <ul className="mt-3 divide-y divide-line">
            {byInterval.map((b) => <li key={b.i} className="flex items-center justify-between py-3 text-[14px]"><span>{intervalLabel(b.i)}</span><span className="text-muted">{b.auto} auto-renew · <b className="text-ink tabular">{b.n}</b></span></li>)}
          </ul>
          <h3 className="mt-6 text-[14px] font-semibold">Failed renewals</h3>
          <ul className="mt-2 divide-y divide-line text-[13.5px]">
            {failed.map((f) => <li key={f.id} className="flex justify-between py-2.5"><Link href={`/admin/users/${f.id}`} className="font-medium hover:underline">{f.name}</Link><span className="text-muted">{fmt(f.renewalFailedAt!)}</span></li>)}
            {!failed.length && <li className="py-3 text-muted">None right now.</li>}
          </ul>
        </section>
        <section className="glass-card overflow-hidden rounded-[26px]">
          <h2 className="px-5 pt-5 text-[17px] font-semibold sm:px-6">Payments</h2>
          <ul className="mt-3 max-h-[560px] divide-y divide-line overflow-y-auto border-t border-line">
            {[...payments.map((p) => ({ id: p.id, at: p.paidAt, who: p.user.businessName || p.user.name, uid: p.user.id, what: `Pro · ${intervalLabel(p.interval)}${p.recurring ? " · auto" : ""}`, amt: p.amount, ref: p.reference })),
              ...boosts.map((b) => ({ id: b.id, at: b.paidAt!, who: b.user.name, uid: b.user.id, what: `Boost · ${b.days} days · ${b.status}`, amt: b.total, ref: b.reference ?? "" }))]
              .sort((a, b) => b.at.getTime() - a.at.getTime())
              .map((p) => (
                <li key={p.id} className="grid grid-cols-[1fr_auto] gap-3 px-5 py-3 text-[13.5px] sm:px-6">
                  <div className="min-w-0"><Link href={`/admin/users/${p.uid}`} className="font-medium hover:underline">{p.who}</Link><p className="truncate text-[12px] text-muted">{p.what} · {fmt(p.at)} · <span className="font-mono">{p.ref}</span></p></div>
                  <b className="tabular">{naira(p.amt)}</b>
                </li>
              ))}
            {!payments.length && !boosts.length && <li className="p-10 text-center text-muted">No payments yet.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
