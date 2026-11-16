import { fmtMoney } from "@/lib/money";

type Pt = { date: Date; handoffs: number; revenue: number };

export function ActivityChart({ data, currency }: { data: Pt[]; currency: string }) {
  const maxH = Math.max(1, ...data.map((d) => d.handoffs));
  const maxR = Math.max(1, ...data.map((d) => d.revenue));
  const n = data.length;
  const line = data.map((d, i) => `${((i + 0.5) / n) * 100},${100 - (d.revenue / maxR) * 92}`).join(" ");
  const hasRev = data.some((d) => d.revenue > 0);
  const fmt = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short" });
  return (
    <div>
      <div className="relative h-48 sm:h-56">
        <div className="absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => <div key={i} className="border-t border-dashed border-line" />)}
        </div>
        <div className="absolute inset-0 flex items-end gap-[3px] sm:gap-1">
          {data.map((d, i) => (
            <div key={i} className="group relative flex h-full flex-1 items-end">
              <div className="w-full rounded-t-[4px] bg-ink/[.12] transition group-hover:bg-ink/25" style={{ height: `${Math.max(d.handoffs ? 3 : 0, (d.handoffs / maxH) * 92)}%` }} />
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-[11.5px] text-white shadow-lg group-hover:block">
                <div className="text-white/60">{fmt(d.date)}</div>
                <div className="tabular">{d.handoffs} chats · {fmtMoney(d.revenue, currency)}</div>
              </div>
            </div>
          ))}
        </div>
        {hasRev && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <polyline points={line} fill="none" stroke="var(--brand)" strokeWidth="2.25" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted tabular">
        <span>{fmt(data[0].date)}</span><span>{fmt(data[Math.floor(n / 2)].date)}</span><span>Today</span>
      </div>
    </div>
  );
}
