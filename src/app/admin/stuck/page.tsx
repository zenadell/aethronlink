import Link from "next/link";
import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { featureOn } from "@/lib/features";

export const dynamic = "force-dynamic";
export const metadata = { title: "Where sellers get stuck · Admin" };

const KIND: Record<string, string> = { idle: "Waited a long time", wander: "Went back and forth", errors: "Hit errors", rage: "Tapped in frustration", search: "Searched, found nothing", newuser: "New and not moving" };
const OUT: Record<string, string> = { shown: "Offered help", tour: "Took a walk-through", asked: "Asked the helper", went: "Went to the page", dismissed: "Not now", muted: "Turned it off" };
const PAGE: Record<string, string> = { "/dashboard": "Home", "/dashboard/profile": "Profile", "/dashboard/links": "Links", "/dashboard/links/new": "Create page", "/dashboard/billing": "Plans", "/dashboard/sales": "Sales", "/dashboard/promote": "Promote", "/dashboard/bio-link": "Link in bio", "/dashboard/settings": "Settings", "/dashboard/studio": "Your agent", "/dashboard/customers": "Customers" };
const page = (p: string) => PAGE[p] ?? (p.startsWith("/dashboard/links/") ? "A link's settings" : p.replace("/dashboard", "") || "Home");

/**
 * Where sellers get stuck (Smart helper): which pages and moments confuse people, whether the help
 * helped, and what they searched for and didn't find. Fix the product here, not one WhatsApp at a time.
 */
export default async function StuckAdmin({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  await requireAdmin();
  const days = (await searchParams).d === "30" ? 30 : 7;
  const since = new Date(Date.now() - days * 864e5);
  const [rows, on] = await Promise.all([
    db.stuckEvent.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 3000 }),
    featureOn("smartHelp"),
  ]);
  const shown = rows.filter((r) => r.outcome === "shown");
  const helped = rows.filter((r) => ["tour", "asked", "went"].includes(r.outcome));
  const muted = rows.filter((r) => r.outcome === "muted").length;
  const sellers = new Set(shown.map((r) => r.userId)).size;
  const count = (list: typeof rows, key: (r: (typeof rows)[number]) => string) => [...list.reduce((m, r) => m.set(key(r), (m.get(key(r)) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const byPage = count(shown, (r) => page(r.path));
  const byKind = count(shown, (r) => r.kind);
  const misses = count(rows.filter((r) => r.kind === "search" && r.outcome === "shown" && r.detail), (r) => r.detail.toLowerCase()).slice(0, 12);
  const users = await db.user.findMany({ where: { id: { in: [...new Set(rows.slice(0, 40).map((r) => r.userId))] } }, select: { id: true, name: true, email: true } });
  const who = (id: string) => users.find((u) => u.id === id);
  const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]";
  const Bars = ({ list, label = (k: string) => k }: { list: [string, number][]; label?: (k: string) => string }) => {
    const max = Math.max(1, ...list.map((x) => x[1]));
    return list.length ? (
      <ul className="mt-3 space-y-2.5">
        {list.map(([k, n]) => (
          <li key={k}>
            <div className="flex justify-between text-[13.5px]"><span className="font-medium text-ink">{label(k)}</span><span className="tabular text-muted">{n}</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/[.05]"><div className="h-full rounded-full bg-[linear-gradient(90deg,#0a9f5c,#5ee39a)]" style={{ width: `${Math.round((n / max) * 100)}%` }} /></div>
          </li>
        ))}
      </ul>
    ) : <p className="mt-3 text-[13px] text-muted">Nothing yet.</p>;
  };
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold">Where sellers get stuck</h1>
          <p className="mt-1 max-w-2xl text-[13.5px] text-muted">The Smart helper notices when a seller seems stuck (waiting a long time, going back and forth, hitting errors, tapping in frustration, searching and not finding) and offers help that fits the moment. This shows where it happens, so you can fix the product itself. It never records what sellers type on their page.</p>
          {!on && <p className="mt-2 inline-flex rounded-full bg-[#fff4d6] px-3 py-1 text-[12.5px] font-medium text-[#8a5a00]">Smart helper is off for sellers. Only you (admin) see it. Switch it on in <Link href="/admin/features" className="ml-1 underline">Features</Link>.</p>}
        </div>
        <div className="flex gap-1.5 rounded-full bg-black/[.04] p-1 text-[12.5px] font-medium">
          {[7, 30].map((d) => <Link key={d} href={`/admin/stuck${d === 30 ? "?d=30" : ""}`} className={`rounded-full px-3 py-1.5 ${days === d ? "bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.06)]" : "text-muted"}`}>{d} days</Link>)}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Stuck moments", shown.length, "times help was offered"],
          ["Took the help", shown.length ? `${Math.round((helped.length / shown.length) * 100)}%` : "—", `${helped.length} walk-throughs, questions or pages`],
          ["Sellers", sellers, "who got stuck at least once"],
          ["Turned it off", muted, "tapped “Don't show these”"],
        ].map(([t, v, s]) => (
          <div key={String(t)} className={card}><p className="text-[12.5px] text-muted">{t}</p><p className="mt-1 text-[26px] font-semibold tracking-[-0.02em] text-ink">{v}</p><p className="mt-0.5 text-[12px] text-muted">{s}</p></div>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className={card}><p className="text-[15px] font-semibold">Pages where it happens</p><Bars list={byPage} /></section>
        <section className={card}><p className="text-[15px] font-semibold">What it looked like</p><Bars list={byKind} label={(k) => KIND[k] ?? k} /></section>
      </div>

      <section className={card}>
        <p className="text-[15px] font-semibold">Searched for, didn&apos;t find</p>
        <p className="mt-0.5 text-[12.5px] text-muted">Words sellers typed in the menu&apos;s search that matched nothing. If something comes up often, it&apos;s a hint to name or place it better.</p>
        {misses.length ? <div className="mt-3 flex flex-wrap gap-2">{misses.map(([q, n]) => <span key={q} className="rounded-full bg-[#f4f6f4] px-3 py-1.5 text-[13px] text-ink">&ldquo;{q}&rdquo; <span className="text-muted">×{n}</span></span>)}</div> : <p className="mt-3 text-[13px] text-muted">Nothing yet.</p>}
      </section>

      <section className={card}>
        <p className="text-[15px] font-semibold">Latest moments</p>
        <ul className="mt-2 divide-y divide-black/[.05]">
          {rows.slice(0, 40).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]">
              <span className="min-w-0">
                <Link href={`/admin/users/${r.userId}`} className="font-medium text-ink hover:underline">{who(r.userId)?.name || who(r.userId)?.email || "Seller"}</Link>
                <span className="text-muted"> · {page(r.path)} · {KIND[r.kind] ?? r.kind}{r.detail ? ` “${r.detail}”` : ""}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium ${["tour", "asked", "went"].includes(r.outcome) ? "bg-[#e3f9ee] text-[#05663a]" : r.outcome === "muted" ? "bg-[#fde8e8] text-[#b42318]" : "bg-black/[.05] text-muted"}`}>{OUT[r.outcome] ?? r.outcome}</span>
                <span className="text-[12px] text-muted">{r.createdAt.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              </span>
            </li>
          ))}
          {!rows.length && <li className="py-5 text-center text-[13px] text-muted">No stuck moments yet.</li>}
        </ul>
      </section>
    </div>
  );
}
