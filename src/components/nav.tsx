"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChart, IconCoins, IconGear, IconGift, IconHome, IconLink, IconMegaphone, IconProfile, IconSpark, IconUsers } from "./icons";
import { LinkPending } from "./nav-pending";

const items = [
  { href: "/dashboard", label: "Overview", short: "Home", Icon: IconHome, exact: true, tab: true },
  { href: "/dashboard/links", label: "Links", Icon: IconLink, tab: true },
  { href: "/dashboard/profile", label: "Profile", Icon: IconProfile, tab: true },
  { href: "/dashboard/sales", label: "Sales", Icon: IconCoins, tab: true },
  { href: "/dashboard/studio", label: "Your agent", short: "Agent", Icon: IconSpark, tab: true, ai: true },
  { href: "/dashboard/promote", label: "Promote", Icon: IconMegaphone },
  { href: "/dashboard/customers", label: "Customers", Icon: IconUsers },
  { href: "/dashboard/report", label: "Weekly report", Icon: IconChart },
  { href: "/dashboard/referrals", label: "Refer & earn", Icon: IconGift },
  { href: "/dashboard/settings", label: "Settings", Icon: IconGear },
];

const isActive = (path: string, href: string, exact?: boolean) => (exact ? path === href : path.startsWith(href));

export function SideNav({ hide = [] }: { hide?: string[] }) {
  const path = usePathname();
  return (
    <div className="space-y-0.5">
      {items.filter((x) => !hide.includes(x.href)).map(({ href, label, Icon, exact, ai }) => {
        const on = isActive(path, href, exact);
        return (
          <Link key={href} href={href} className={`flex h-9 items-center gap-3 rounded-[11px] px-2.5 text-[13.5px] transition active:scale-[.98] ${on ? "bg-black/[.05] font-medium text-ink" : "text-ink-2 hover:bg-black/[.03] hover:text-ink"}`}>
            <Icon className={`h-[18px] w-[18px] ${on ? "text-ink" : "text-muted"}`} /> {label}
            {ai && <span className="ml-auto rounded-full bg-[#efeaff] px-1.5 py-px text-[10px] font-semibold text-[#5a3fe0]">AI</span>}
            <LinkPending dot={!ai} />
          </Link>
        );
      })}
    </div>
  );
}

export function TabBar({ hide = [] }: { hide?: string[] }) {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-black/[.07] bg-white/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 lg:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5">
        {items.filter((x) => x.tab && !hide.includes(x.href)).map(({ href, label, short, Icon, exact }) => {
          const on = isActive(path, href, exact);
          return (
            <Link key={href} href={href} className={`relative flex h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] transition active:scale-[.96] ${on ? "font-semibold text-ink" : "text-muted"}`}>
              {on && <span className="absolute top-0 h-[2px] w-6 rounded-full bg-ink" />}
              <Icon className={`h-[21px] w-[21px] ${on ? "text-ink" : ""}`} />
              {short ?? label}
              <LinkPending />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
