import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { Card } from "@/components/ui";
import { CardKicker } from "@/components/dash/tint-icon";
import { WinBackButton } from "@/components/ai/win-back";

export const metadata = { title: "Customers · AethronLink" };
const QUIET = 30;
const VIEWS = [["all", "Everyone"], ["repeat", "Repeat buyers"], ["quiet", "Gone quiet"], ["top", "Top spenders"]] as const;

function ago(d: Date) {
  const days = Math.floor((Date.now() - d.getTime()) / 864e5);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 30 ? `${days} days ago` : days < 365 ? `${Math.floor(days / 30)} mo ago` : `${Math.floor(days / 365)} yr ago`;
}

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const user = await requireUser();
  const { view = "all" } = await searchParams;
  const all = await db.customer.findMany({ where: { userId: user.id }, orderBy: { lastSaleAt: "desc" }, include: { sales: { orderBy: { createdAt: "desc" }, take: 1, include: { channel: true } } } });
  const cut = Date.now() - QUIET * 864e5;
  const repeat = all.filter((c) => c.orders > 1);
  const quiet = all.filter((c) => c.lastSaleAt.getTime() < cut);
  const topLine = [...all].sort((a, b) => b.spent - a.spent)[Math.max(0, Math.ceil(all.length * 0.1) - 1)]?.spent ?? Infinity;
  const total = all.reduce((a, c) => a + c.spent, 0);
  const repeatRev = repeat.reduce((a, c) => a + c.spent, 0);
  const list = view === "repeat" ? repeat : view === "quiet" ? quiet : view === "top" ? [...all].sort((a, b) => b.spent - a.spent).slice(0, 20) : all;
  const cur = user.currency;

  return (
    <div className="space-y-5">
      <div className="rise">
        <p className="text-[14px] text-muted">Your customer book</p>
        <h1 className="font-display mt-1.5 text-[34px] font-semibold leading-none sm:text-[42px]">The people who pay you.</h1>
        <p className="mt-3 max-w-xl text-[14.5px] text-ink-2">Built automatically from the sales you log. It&apos;s yours, it lives outside WhatsApp, and it survives a ban.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([
          ["users", "violet", "#6a4dff", "Customers", String(all.length), `${repeat.length} bought more than once`],
          ["target", "green", "#0a9f5c", "Repeat rate", all.length ? `${Math.round((repeat.length / all.length) * 100)}%` : "–", "of buyers came back"],
          ["money", "teal", "#0b9a90", "From repeat buyers", fmtMoney(repeatRev, cur, true), total ? `${Math.round((repeatRev / total) * 100)}% of all revenue` : "log sales to see"],
          ["clock", "orange", "#e07a00", "Gone quiet", String(quiet.length), `no order in ${QUIET}+ days`],
        ] as const).map(([icon, tint, color, k, v, sub], i) => (
          <Card key={k} className={`rise rise-${i + 2} p-4 sm:p-5`}>
            <CardKicker icon={icon} tint={tint} color={color}>{k}</CardKicker>
            <p className="font-display mt-3 text-[28px] font-semibold leading-none tabular sm:text-[32px]">{v}</p>
            <p className="mt-1.5 text-[12px] text-muted">{sub}</p>
          </Card>
        ))}
      </div>

      {quiet.length > 0 && view !== "quiet" && (
        <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[#eef9f6] via-[#f3f1ff] to-white p-5 shadow-[0_0_0_1px_rgba(11,179,168,.16)] sm:p-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-medium text-muted">Money waiting</p>
              <p className="mt-1 text-[16px] leading-snug text-ink"><b>{quiet.length} customers</b> who spent <b className="text-money">{fmtMoney(quiet.reduce((a, c) => a + c.spent, 0), cur)}</b> haven&apos;t ordered in a month. AI writes each one a personal message in one tap.</p>
            </div>
            <Link href="?view=quiet" className="rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-white">See who →</Link>
          </div>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex gap-1 overflow-x-auto border-b border-line p-2">
          {VIEWS.map(([k, label]) => (
            <Link key={k} href={`?view=${k}`} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] transition ${view === k ? "bg-white font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.06),0_1px_3px_rgba(0,0,0,.06)]" : "text-muted hover:text-ink"}`}>
              {label} <span className="text-faint">{k === "all" ? all.length : k === "repeat" ? repeat.length : k === "quiet" ? quiet.length : Math.min(20, all.length)}</span>
            </Link>
          ))}
        </div>
        {list.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium">{all.length ? "Nobody here yet" : "Your customer book is empty"}</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{all.length ? "Try another view." : "When you log a sale, add the buyer's name or paste their payment alert. AI picks out the name and number for you."}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((c) => {
              const isQuiet = c.lastSaleAt.getTime() < cut;
              const last = c.sales[0];
              return (
                <li key={c.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-3.5 px-4 py-3.5 sm:grid-cols-[auto_1fr_110px_120px_auto] sm:px-6">
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-b from-[#ece9ff] to-[#ddd6ff] text-[14px] font-semibold text-[#5a3fe0]">{c.name.charAt(0).toUpperCase()}</div>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-[14.5px] font-medium text-ink">
                      <span className="truncate">{c.name}</span>
                      {c.orders > 1 && <span className="rounded-full bg-brand-soft px-2 py-px text-[11px] font-medium text-brand-ink">{c.orders}× buyer</span>}
                      {c.spent >= topLine && all.length >= 5 && <span className="rounded-full bg-[#fff4d6] px-2 py-px text-[11px] font-medium text-[#9a6b00]">Top 10%</span>}
                      {isQuiet && <span className="rounded-full bg-warn-soft px-2 py-px text-[11px] font-medium text-warn">Quiet</span>}
                    </p>
                    <p className="truncate text-[12px] text-muted">{c.phone ? formatPhone(c.phone) : "No phone"}{last?.channel ? ` · via ${last.channel.name}` : ""}{last?.note ? ` · ${last.note}` : ""}</p>
                  </div>
                  <div className="hidden text-right sm:block"><p className="font-display text-[15px] font-semibold tabular">{fmtMoney(c.spent, cur)}</p><p className="text-[11px] text-faint">lifetime</p></div>
                  <div className="hidden text-right sm:block"><p className="text-[13.5px] text-ink">{ago(c.lastSaleAt)}</p><p className="text-[11px] text-faint">last order</p></div>
                  <WinBackButton id={c.id} name={c.name} primary={isQuiet} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
