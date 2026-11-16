import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Logo, LinkButton } from "@/components/ui";
import { SideNav, TabBar } from "@/components/nav";
import { LogSaleButton, type ChannelOpt } from "@/components/log-sale";
import { IconLogout, IconPlus, IconShield } from "@/components/icons";
import { CopyButton } from "@/components/copy";
import { logout } from "../(auth)/actions";
import { fmtMoney } from "@/lib/money";
import { effectivePlan } from "@/lib/plans";
import { BillingBanner } from "@/components/billing-banner";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const links = await db.link.findMany({ where: { userId: user.id }, include: { channels: true }, orderBy: { createdAt: "asc" } });
  const opts: ChannelOpt[] = links.flatMap((l) => [
    { value: `${l.id}:`, label: `${links.length > 1 ? l.title + " · " : ""}Direct link` },
    ...l.channels.map((c) => ({ value: `${l.id}:${c.id}`, label: `${links.length > 1 ? l.title + " · " : ""}${c.name}` })),
  ]);
  const sym = fmtMoney(0, user.currency).replace(/[\d.,\s]/g, "");
  const seller = effectivePlan(user) === "seller";
  const name = user.businessName ?? user.name;
  const main = links[0];
  const host = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/^https?:\/\//, "");
  const shield = !main ? null : links.some((l) => l.useBackup) ? "backup" : links.some((l) => l.backupPhone) ? "ready" : "off";

  return (
    <div className="relative min-h-dvh lg:grid lg:grid-cols-[268px_1fr]">
      {/* ambient light */}
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden" aria-hidden>
        <div className="absolute -top-60 left-[30%] h-[520px] w-[720px] rounded-full bg-brand/[.08] blur-[120px]" />
        <div className="absolute -top-40 right-[-10%] h-[420px] w-[520px] rounded-full bg-violet/[.07] blur-[120px]" />
      </div>

      <aside className="sticky top-0 z-20 hidden h-dvh flex-col border-r border-line bg-[#070a09]/70 px-4 py-5 backdrop-blur-xl lg:flex">
        <Link href="/dashboard" className="px-2"><Logo /></Link>

        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-line bg-white/[.025] p-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-signal to-brand font-display text-[15px] font-bold text-canvas">{name.charAt(0).toUpperCase()}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-medium text-ink">{name}</p>
            <Link href="/dashboard/billing" className={`text-[11.5px] font-medium ${seller ? "text-brand" : "text-signal hover:underline"}`}>{seller ? "Seller plan" : "Free · Upgrade →"}</Link>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          {links.length > 0 && <LogSaleButton channels={opts} currencySymbol={sym} className="w-full" />}
          <LinkButton href="/dashboard/links/new" variant="secondary" className="w-full"><IconPlus /> New link</LinkButton>
        </div>

        <p className="mb-2 mt-7 px-3 font-mono text-[10.5px] uppercase tracking-[.16em] text-faint">Workspace</p>
        <SideNav />

        <div className="mt-auto space-y-3">
          {shield && (
            <Link href={main ? `/dashboard/links/${main.id}#settings` : "#"} className={`block rounded-2xl border p-3.5 transition hover:brightness-110 ${shield === "ready" ? "border-brand/25 bg-brand-soft" : shield === "backup" ? "border-warn/30 bg-warn-soft" : "border-line bg-white/[.025]"}`}>
              <div className="flex items-center gap-2.5">
                <span className={`relative grid h-8 w-8 place-items-center rounded-lg ${shield === "ready" ? "bg-brand/20 text-brand" : shield === "backup" ? "bg-warn/20 text-warn" : "bg-white/[.06] text-muted"}`}>
                  <IconShield className="h-4 w-4" />
                  {shield === "ready" && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-brand shadow-[0_0_8px_#34d399]" />}
                </span>
                <div>
                  <p className="text-[13px] font-medium text-ink">{shield === "ready" ? "Ban shield on" : shield === "backup" ? "Running on backup" : "Not ban-proof"}</p>
                  <p className="text-[11.5px] text-muted">{shield === "ready" ? "Backup number ready" : shield === "backup" ? "Buyers go to backup" : "Add a backup number"}</p>
                </div>
              </div>
            </Link>
          )}
          <div className="flex items-center justify-between px-2">
            <p className="truncate text-[12px] text-muted">{user.email}</p>
            <form action={logout}><button aria-label="Sign out" className="grid h-8 w-8 place-items-center rounded-lg text-faint transition hover:bg-white/[.06] hover:text-ink"><IconLogout className="h-4 w-4" /></button></form>
          </div>
        </div>
      </aside>

      <div className="relative z-10 min-w-0 pb-28 lg:pb-12">
        <header className="sticky top-0 z-30 border-b border-line bg-canvas/70 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
            <Link href="/dashboard" className="lg:hidden"><Logo /></Link>
            {main ? (
              <div className="hidden items-center gap-3 lg:flex">
                <span className="relative flex h-2 w-2"><span className="ping-soft absolute inset-0 rounded-full bg-brand" /><span className="relative h-2 w-2 rounded-full bg-brand" /></span>
                <span className="font-mono text-[12.5px] text-ink-2">{host}/<span className="text-ink">{main.slug}</span></span>
                <CopyButton text={`${process.env.NEXT_PUBLIC_APP_URL}/${main.slug}`} />
              </div>
            ) : <span className="hidden lg:block" />}
            <div className="flex items-center gap-2">
              {!seller && <Link href="/dashboard/billing" className="hidden rounded-full border border-signal/30 bg-signal/10 px-3.5 py-1.5 text-[12.5px] font-medium text-signal transition hover:bg-signal/15 sm:block">Upgrade to Seller</Link>}
              {links.length > 0 && <span className="lg:hidden"><LogSaleButton channels={opts} currencySymbol={sym} label="Sale" className="!h-9 !px-3.5" /></span>}
              <form action={logout} className="lg:hidden"><button aria-label="Sign out" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-white/[.06]"><IconLogout /></button></form>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1240px] px-4 py-7 sm:px-6 lg:px-10 lg:py-10"><BillingBanner user={user} />{children}</main>
      </div>
      <TabBar />
    </div>
  );
}
