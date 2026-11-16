import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtMoney } from "@/lib/money";
import { Card } from "@/components/ui";
import { deleteSale } from "../actions";
import { limitsFor } from "@/lib/plans";
import { btn } from "@/components/ui";

export const metadata = { title: "Sales · AethronLink" };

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
        <h1 className="font-display text-gradient text-[32px] font-semibold leading-tight sm:text-[40px]">Sales</h1>
        <a href={limitsFor(user).csv ? "/api/export/sales" : "/dashboard/billing"} className={btn("secondary")}>Export CSV{!limitsFor(user).csv && <span className="rounded-full bg-signal text-canvas px-1.5 text-[10.5px] font-semibold">Seller</span>}</a>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[
          [now.toLocaleDateString("en", { month: "long" }), fmtMoney(total, user.currency, true)],
          ["Average order", fmtMoney(avg, user.currency, true)],
          ["Matched by ref", `${withRef}%`],
        ].map(([k, v]) => (
          <Card key={k} className="p-4 sm:p-5"><p className="text-[12.5px] text-muted">{k}</p><p className="font-display mt-2 text-2xl font-semibold tabular sm:text-[28px]">{v}</p></Card>
        ))}
      </div>
      <Card className="overflow-hidden">
        {sales.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium">No sales logged yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted">When a buyer pays, tap <b>Log a sale</b> and paste their first message. It takes about five seconds and it&apos;s how you find out which post earned the money.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {sales.map((s) => (
              <li key={s.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {s.channel?.name ?? "Direct link"}
                    {s.handoff?.ref && <code className="rounded bg-sunken px-1.5 font-mono text-[11.5px] text-ink-2">{s.handoff.ref}</code>}
                  </p>
                  <p className="truncate text-xs text-muted">{s.createdAt.toLocaleDateString("en", { day: "numeric", month: "short" })} · {s.createdAt.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}{s.note ? ` · ${s.note}` : ""}</p>
                </div>
                <p className="font-display text-[17px] font-semibold tabular">{fmtMoney(s.amount, s.currency)}</p>
                <form action={deleteSale}><input type="hidden" name="id" value={s.id} /><button aria-label="Delete sale" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger">✕</button></form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
