import Link from "next/link";
import { userRows } from "@/lib/admin/stats";
import { naira, sourceLabel } from "@/components/admin/viz";
import { StateBadge } from "@/components/admin/state-badge";

export const dynamic = "force-dynamic";
const STATES = [["", "All"], ["trial", "Trial"], ["pro", "Pro"], ["grace", "Grace"], ["expired", "Paused"], ["new", "No link"], ["suspended", "Suspended"]] as const;
const SOURCES = ["", "instagram", "tiktok", "whatsapp", "facebook", "google", "aethronlink", "direct", "other"];
const ago = (d: Date | null) => { if (!d) return "–"; const s = (Date.now() - d.getTime()) / 864e5; return s < 1 ? "today" : s < 2 ? "yesterday" : s < 30 ? `${Math.floor(s)}d ago` : d.toLocaleDateString("en", { day: "numeric", month: "short", year: "2-digit" }); };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; state?: string; source?: string }> }) {
  const { q = "", state = "", source = "" } = await searchParams;
  const where = {
    ...(q ? { OR: [{ email: { contains: q.toLowerCase() } }, { name: { contains: q } }, { businessName: { contains: q } }, { links: { some: { slug: { contains: q.toLowerCase() } } } }] } : {}),
    ...(source ? { signupSource: source } : {}),
  };
  const all = await userRows(where, 500);
  const rows = state ? all.filter((r) => r.access.state === state) : all;
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams(Object.entries({ q, state, source, ...o }).filter(([, v]) => v)).toString();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[34px] font-semibold leading-none tracking-[-0.04em]">Users</h1>
        <form className="flex items-center gap-2 rounded-full bg-white p-1 pl-4 shadow-[0_0_0_1px_rgba(0,0,0,.07)]">
          {state && <input type="hidden" name="state" value={state} />}{source && <input type="hidden" name="source" value={source} />}
          <input name="q" defaultValue={q} placeholder="Name, email, business or link" aria-label="Search users" className="h-9 w-64 bg-transparent text-[14px] outline-none" />
          <button className="h-9 rounded-full bg-ink px-4 text-[13px] font-medium text-white">Search</button>
        </form>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {STATES.map(([k, l]) => <Link key={k} href={qs({ state: k })} className={`rounded-full px-3.5 py-1.5 text-[13px] ${state === k ? "bg-ink font-medium text-white" : "bg-white text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.07)]"}`}>{l}</Link>)}
        <span className="mx-1 h-5 w-px bg-black/10" />
        <form className="flex items-center gap-2">
          {q && <input type="hidden" name="q" value={q} />}{state && <input type="hidden" name="state" value={state} />}
          <select name="source" defaultValue={source} aria-label="Signup source" className="h-8 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.07)] outline-none">
            {SOURCES.map((s) => <option key={s} value={s}>{s ? sourceLabel(s) : "Any source"}</option>)}
          </select>
          <button className="h-8 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.07)]">Filter</button>
        </form>
        <span className="ml-auto text-[13px] text-muted">{rows.length} {rows.length === 1 ? "user" : "users"}</span>
      </div>

      <div className="glass-card overflow-hidden rounded-[24px]">
        <div className="hidden grid-cols-[1.6fr_100px_120px_120px_80px_100px_90px] gap-3 border-b border-line px-5 py-3 text-[12px] font-medium text-muted lg:grid">
          <span>User</span><span>Plan</span><span>Came from</span><span>Location</span><span className="text-right">Chats 30d</span><span className="text-right">Paid us</span><span className="text-right">Joined</span>
        </div>
        <ul className="divide-y divide-line">
          {rows.slice(0, 200).map((r) => (
            <li key={r.id}>
              <Link href={`/admin/users/${r.id}`} className="grid grid-cols-[1fr_auto] items-center gap-3 px-5 py-3 transition hover:bg-black/[.025] lg:grid-cols-[1.6fr_100px_120px_120px_80px_100px_90px]">
                <div className="flex min-w-0 items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.avatarUrl ? <img src={r.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#e9f7ef] to-[#d3f0e1] text-[13px] font-semibold text-brand-ink">{r.name.charAt(0).toUpperCase()}</span>}
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-ink">{r.businessName || r.name} {r.role === "admin" && <span className="ml-1 rounded bg-ink px-1 text-[10px] text-white">ADMIN</span>}</p>
                    <p className="truncate text-[12px] text-muted">{r.email} · {r._count.links} link{r._count.links === 1 ? "" : "s"}</p>
                  </div>
                </div>
                <span><StateBadge state={r.access.state} days={r.access.daysLeft} /></span>
                <span className="hidden text-[13px] text-ink-2 lg:block">{sourceLabel(r.signupSource)}</span>
                <span className="hidden truncate text-[13px] text-ink-2 lg:block">{r.signupCity ?? "–"}</span>
                <span className="hidden text-right text-[13px] tabular lg:block">{r.chats30}</span>
                <span className="hidden text-right text-[13px] font-medium tabular lg:block">{r.paid ? naira(r.paid, true) : "–"}</span>
                <span className="hidden text-right text-[12.5px] text-muted lg:block">{ago(r.createdAt)}</span>
              </Link>
            </li>
          ))}
          {!rows.length && <li className="p-12 text-center text-[14px] text-muted">No users match.</li>}
        </ul>
      </div>
    </div>
  );
}
