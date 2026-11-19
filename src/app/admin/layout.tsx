import Link from "next/link";
import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { Logo } from "@/components/ui";
import { AdminNav } from "@/components/admin/nav";

export const metadata = { title: "Admin · Knotfy", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [listings, reports, boosts] = await Promise.all([
    db.link.count({ where: { listing: "pending" } }),
    db.report.count({ where: { status: "open" } }),
    db.boost.count({ where: { status: "queued" } }),
  ]);
  return (
    <div className="relative min-h-dvh bg-[#f5f5f7] lg:grid lg:grid-cols-[252px_1fr]">
      <div className="wash pointer-events-none fixed inset-0" aria-hidden>
        <span className="-left-[8%] -top-[12%] h-[520px] w-[620px] bg-[#d9f3e6] opacity-60" />
        <span className="right-[-8%] top-[10%] h-[480px] w-[560px] bg-[#e3ebff] opacity-60" />
      </div>
      <aside className="sticky top-0 z-20 hidden h-dvh flex-col border-r border-white/70 bg-white/55 px-3.5 py-5 backdrop-blur-2xl lg:flex">
        <div className="flex items-center gap-2 px-2"><Link href="/admin"><Logo /></Link><span className="rounded-full bg-ink px-2 py-0.5 text-[10.5px] font-semibold text-white">ADMIN</span></div>
        <form action="/admin/users" className="mx-1 mt-5">
          <input name="q" placeholder="Search users…" aria-label="Search users" className="h-10 w-full rounded-xl bg-white px-3.5 text-[13.5px] shadow-[0_0_0_1px_rgba(0,0,0,.07)] outline-none placeholder:text-faint focus:shadow-[0_0_0_1.5px_var(--brand)]" />
        </form>
        <div className="mt-4"><AdminNav counts={{ mod: listings + reports, boost: boosts }} /></div>
        <div className="mt-auto space-y-2 px-1">
          <Link href="/dashboard" className="flex h-10 items-center justify-center rounded-xl bg-white text-[13px] font-medium text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.06)] hover:text-ink">← My seller dashboard</Link>
          <p className="truncate px-2 text-[12px] text-muted">{admin.email}</p>
        </div>
      </aside>
      <div className="relative z-10 min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/60 bg-white/50 px-4 backdrop-blur-2xl lg:hidden">
          <div className="flex items-center gap-2"><Logo /><span className="rounded-full bg-ink px-2 py-0.5 text-[10.5px] font-semibold text-white">ADMIN</span></div>
          <Link href="/admin/users" className="text-[13px] text-ink-2">Users</Link>
        </header>
        <div className="flex gap-1 overflow-x-auto border-b border-white/60 bg-white/40 px-3 py-2 text-[13px] lg:hidden">
          {[["/admin", "Overview"], ["/admin/users", "Users"], ["/admin/money", "Money"], ["/admin/moderation", "Moderation"], ["/admin/boosts", "Boosts"], ["/admin/posters", "Posters"], ["/admin/reviews", "Reviews"], ["/admin/emails", "Emails"], ["/admin/ai", "AI"], ["/admin/audit", "Audit"]].map(([h, l]) => <Link key={h} href={h} className="whitespace-nowrap rounded-full px-3 py-1 text-ink-2 hover:bg-white">{l}</Link>)}
        </div>
        <main className="mx-auto max-w-[1320px] px-4 py-7 sm:px-6 lg:px-10 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
