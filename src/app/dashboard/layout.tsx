import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Logo, LinkButton } from "@/components/ui";
import { SideNav, TabBar } from "@/components/nav";
import { LogSaleButton, type ChannelOpt } from "@/components/log-sale";
import { IconGear, IconLogout, IconPlus, IconShield } from "@/components/icons";
import { CopyButton } from "@/components/copy";
import { logout } from "../(auth)/actions";
import { fmtMoney } from "@/lib/money";
import { access } from "@/lib/plans";
import { BillingBanner } from "@/components/billing-banner";
import { Flash } from "@/components/flash";
import { ResendVerify } from "@/components/settings-forms";
import { Suspense } from "react";
import { impersonating } from "@/lib/admin/guard";
import { stopViewing } from "../admin/actions";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const links = await db.link.findMany({ where: { userId: user.id }, include: { channels: true }, orderBy: { createdAt: "asc" } });
  const opts: ChannelOpt[] = links.flatMap((l) => [
    { value: `${l.id}:`, label: `${links.length > 1 ? l.title + " · " : ""}Direct link` },
    ...l.channels.map((c) => ({ value: `${l.id}:${c.id}`, label: `${links.length > 1 ? l.title + " · " : ""}${c.name}` })),
  ]);
  const sym = fmtMoney(0, user.currency).replace(/[\d.,\s]/g, "");
  const acc = access(user);
  const viewing = await impersonating();
  if (!viewing && (!user.lastSeenAt || Date.now() - user.lastSeenAt.getTime() > 10 * 6e4)) await db.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } });
  const seller = acc.state === "pro";
  const planLabel = { pro: "Pro plan", trial: `Trial · ${acc.daysLeft}d left`, grace: "Pro · ending", expired: "Paused · Renew →", new: "Start free trial →", suspended: "Suspended" }[acc.state];
  const name = user.businessName ?? user.name;
  const main = links[0];
  const host = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/^https?:\/\//, "");
  const shield = !main ? null : links.some((l) => l.useBackup) ? "backup" : links.some((l) => l.backupPhone) ? "ready" : "off";

  return (
    <div className="relative min-h-dvh lg:grid lg:grid-cols-[268px_1fr]">
      {viewing && (
        <form action={stopViewing} className="fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-3 bg-ink px-4 py-2 text-[13px] text-white">
          <span>Admin view: you&apos;re seeing <b>{user.email}</b>&apos;s dashboard. Changes you make are real.</span>
          <button className="rounded-full bg-white px-3 py-1 text-[12.5px] font-semibold text-ink">Back to admin</button>
        </form>
      )}
      {/* ambient light */}
      <div className="wash live pointer-events-none fixed inset-0 -z-0" aria-hidden>
        <span className="-left-[5%] -top-[10%] h-[560px] w-[640px] bg-[#c3f0da]" />
        <span className="right-[-6%] top-[8%] h-[520px] w-[560px] bg-[#d3e6ff]" />
        <span className="left-[35%] bottom-[-14%] h-[480px] w-[700px] bg-[#e9e1ff] opacity-60" />
      </div>

      <aside className="sticky top-0 z-20 hidden h-dvh flex-col border-r border-white/70 bg-white/45 px-4 py-5 backdrop-blur-2xl backdrop-saturate-150 shadow-[inset_-1px_0_0_rgba(0,0,0,.04)] lg:flex">
        <Link href="/dashboard" className="px-2"><Logo /></Link>

        <div className="mt-6 flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-[0_0_0_1px_rgba(0,0,0,.05),0_1px_2px_rgba(0,0,0,.04)]">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] text-[15px] font-semibold text-white">{name.charAt(0).toUpperCase()}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-medium text-ink">{name}</p>
            <Link href="/dashboard/billing" className={`text-[11.5px] font-medium ${seller ? "text-brand" : "text-brand hover:underline"}`}>{planLabel}</Link>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          {links.length > 0 && <LogSaleButton channels={opts} currencySymbol={sym} className="w-full" />}
          <LinkButton href="/dashboard/links/new" variant="secondary" className="w-full"><IconPlus /> New link</LinkButton>
        </div>

        <p className="mb-2 mt-7 px-3 text-[12.5px] font-medium text-muted">Workspace</p>
        <SideNav />

        <div className="mt-auto space-y-3">
          {shield && (
            <Link href={main ? `/dashboard/links/${main.id}#settings` : "#"} className={`block rounded-2xl border p-3.5 transition hover:brightness-110 ${shield === "ready" ? "border-transparent bg-brand-soft" : shield === "backup" ? "border-transparent bg-warn-soft" : "border-transparent bg-white shadow-[0_0_0_1px_rgba(0,0,0,.05)]"}`}>
              <div className="flex items-center gap-2.5">
                <span className={`relative grid h-8 w-8 place-items-center rounded-lg ${shield === "ready" ? "bg-white text-brand shadow-sm" : shield === "backup" ? "bg-white text-warn shadow-sm" : "bg-black/[.05] text-muted"}`}>
                  <IconShield className="h-4 w-4" />
                  {shield === "ready" && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-brand ring-2 ring-white" />}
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
            <form action={logout}><button aria-label="Sign out" className="grid h-8 w-8 place-items-center rounded-lg text-faint transition hover:bg-black/[.04] hover:text-ink"><IconLogout className="h-4 w-4" /></button></form>
          </div>
        </div>
      </aside>

      <div className="relative z-10 min-w-0 pb-28 lg:pb-12">
        <header className="sticky top-0 z-30 border-b border-white/60 bg-white/40 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_1px_0_rgba(0,0,0,.04)]">
          <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
            <Link href="/dashboard" className="lg:hidden"><Logo /></Link>
            {main ? (
              <div className="hidden items-center gap-3 lg:flex">
                <span className="relative flex h-2 w-2"><span className="ping-soft absolute inset-0 rounded-full bg-brand" /><span className="relative h-2 w-2 rounded-full bg-brand" /></span>
                <span className="text-[13.5px] text-muted">{host}/<span className="font-medium text-ink">{main.slug}</span></span>
                <CopyButton text={`${process.env.NEXT_PUBLIC_APP_URL}/${main.slug}`} />
              </div>
            ) : <span className="hidden lg:block" />}
            <div className="flex items-center gap-2">
              {!seller && acc.state !== "new" && <Link href="/dashboard/billing" className="hidden rounded-full bg-brand-soft px-3.5 py-1.5 text-[13px] font-medium text-brand-ink transition hover:bg-[#d6f0e2] sm:block">{acc.state === "trial" ? "Choose a plan" : "Renew Pro"}</Link>}
              {links.length > 0 && <span className="lg:hidden"><LogSaleButton channels={opts} currencySymbol={sym} label="Sale" className="!h-9 !px-3.5" /></span>}
              <Link href="/dashboard/settings" aria-label="Settings" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-black/[.04] lg:hidden"><IconGear /></Link>
              <form action={logout} className="lg:hidden"><button aria-label="Sign out" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-black/[.04]"><IconLogout /></button></form>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1240px] px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          <Suspense><Flash /></Suspense>
          {!user.emailVerifiedAt && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/80 px-4 py-3 text-[13.5px] text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.06)] backdrop-blur">
              <span>📩 Confirm your email: we sent a link to <b className="text-ink">{user.email}</b>.</span>
              <ResendVerify compact />
            </div>
          )}
          <BillingBanner user={user} />{children}
        </main>
      </div>
      <TabBar />
    </div>
  );
}
