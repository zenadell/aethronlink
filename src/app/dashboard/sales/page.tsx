import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtMoney } from "@/lib/money";
import { Card } from "@/components/ui";
import { deleteSale } from "../actions";
import { limitsFor } from "@/lib/plans";
import { btn } from "@/components/ui";

export const metadata = { title: "Sales · Knotfy" };

export default async function SalesPage() {
  const user = await requireUser();
  const sales = await db.sale.findMany({
    where: { link: { userId: user.id } }, orderBy: { createdAt: "desc" }, take: 200,
    include: { channel: true, handoff: { select: { ref: true } }, link: { select: { title: true } } },
  });
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonth = sales.filter((s) => s.createdAt >= monthStart);
  const total = thisMonth.reduce((a, s) => a + s.amount, 0);
  const avg = thisMonth.length ? total / thisMonth.length : 0;
  const withRef = sales.length ? Math.round((sales.filter((s) => s.handoffId).length / sales.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[13.5px] text-muted">Every payment you&apos;ve logged</p><h1 className="mt-1 text-ink">Sales</h1></div>
        <a href={limitsFor(user).csv ? "/api/export/sales" : "/dashboard/billing"} className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.16)]">Export CSV{!limitsFor(user).csv && <span className="rounded-full bg-[#efeaff] px-1.5 text-[10.5px] font-semibold text-[#5a3fe0]">Pro</span>}</a>
      </div>
      <Card className="grid grid-cols-3 overflow-hidden">
        {[
          [`${now.toLocaleDateString("en", { month: "long" })}`, fmtMoney(total, user.currency, true), `${thisMonth.length} sale${thisMonth.length === 1 ? "" : "s"}`],
          ["Avg order", thisMonth.length ? fmtMoney(avg, user.currency, true) : "—", "this month"],
          ["Matched", sales.length ? `${withRef}%` : "—", "by ref code"],
        ].map(([k, v, sub], i) => (
          <div key={k} className={`min-w-0 px-4 py-4 sm:px-5 sm:py-5 ${i ? "border-l border-black/[.06]" : ""}`}>
            <p className="truncate text-[12.5px] text-muted">{k}</p>
            <p className="mt-1.5 truncate text-[20px] font-semibold leading-none tracking-[-0.03em] tabular text-ink sm:text-[26px]">{v}</p>
            <p className="mt-1.5 truncate text-[11.5px] text-muted">{sub}</p>
          </div>
        ))}
      </Card>
      <Card className="overflow-hidden">
        {sales.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <span className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-full bg-[#e9f9ef] text-[#05663a]"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></span>
            <p className="text-[15px] font-semibold text-ink">No sales logged yet</p>
            <p className="mx-auto mt-1.5 max-w-[300px] text-[13.5px] leading-relaxed text-muted">When a buyer pays, tap <b className="font-medium text-ink-2">+ Sale</b> and drop in the payment screenshot. Your agent reads it, and you see which post earned it.</p>
          </div>
        ) : (
          <ul className="divide-y divide-black/[.05]">
            {sales.map((s) => (
              <li key={s.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {s.channel?.name ?? "Direct link"}
                    {s.handoff?.ref && <code className="rounded bg-sunken px-1.5 font-mono text-[11.5px] text-ink-2">{s.handoff.ref}</code>}
                  </p>
                  <p className="truncate text-xs text-muted">{s.createdAt.toLocaleDateString("en", { day: "numeric", month: "short" })} · {s.createdAt.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}{s.note ? ` · ${s.note}` : ""}</p>
                </div>
                <p className="text-[15px] font-semibold tabular text-ink">{fmtMoney(s.amount, s.currency)}</p>
                <form action={deleteSale}><input type="hidden" name="id" value={s.id} /><button aria-label="Delete sale" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger">✕</button></form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
