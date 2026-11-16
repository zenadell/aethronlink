import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Logo, LinkButton } from "@/components/ui";
import { SideNav, TabBar } from "@/components/nav";
import { LogSaleButton, type ChannelOpt } from "@/components/log-sale";
import { IconLogout, IconPlus } from "@/components/icons";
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

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-3 py-5 lg:flex">
        <Link href="/dashboard" className="px-2.5"><Logo /></Link>
        <div className="mt-7 flex flex-col gap-2 px-0.5">
          {links.length > 0 && <LogSaleButton channels={opts} currencySymbol={sym} className="w-full" />}
          <LinkButton href="/dashboard/links/new" variant="secondary" className="w-full"><IconPlus /> New link</LinkButton>
        </div>
        <div className="mt-6"><SideNav /></div>
        <div className="mt-auto rounded-xl border border-line bg-surface p-3">
          <p className="truncate text-[13px] font-medium">{user.businessName ?? user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
          <div className="mt-2 flex items-center justify-between">
            <Link href="/dashboard/billing" className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${seller ? "bg-brand-soft text-brand" : "bg-signal text-ink hover:brightness-95"}`}>{seller ? "Seller" : "Free · Upgrade"}</Link>
            <form action={logout}><button className="flex items-center gap-1 text-xs text-muted hover:text-ink"><IconLogout className="h-3.5 w-3.5" /> Sign out</button></form>
          </div>
        </div>
      </aside>

      <div className="min-w-0 pb-24 lg:pb-10">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/85 px-4 backdrop-blur lg:hidden">
          <Link href="/dashboard"><Logo /></Link>
          <div className="flex items-center gap-2">
            {!seller && <Link href="/dashboard/billing" className="rounded-full border border-line px-3 py-1.5 text-[12px] font-medium text-ink-2">Upgrade</Link>}
            {links.length > 0 && <LogSaleButton channels={opts} currencySymbol={sym} label="Sale" className="!h-9 !px-3.5" />}
            <form action={logout}><button aria-label="Sign out" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-sunken"><IconLogout /></button></form>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10"><BillingBanner user={user} />{children}</main>
      </div>
      <TabBar />
    </div>
  );
}
