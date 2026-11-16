"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChart, IconCoins, IconGear, IconHome, IconLink, IconMegaphone, IconSpark, IconUsers } from "./icons";

const items = [
  { href: "/dashboard", label: "Overview", Icon: IconHome, exact: true, tab: true },
  { href: "/dashboard/studio", label: "AI Studio", short: "Studio", Icon: IconSpark, tab: true, ai: true },
  { href: "/dashboard/promote", label: "Promote", Icon: IconMegaphone, tab: true },
  { href: "/dashboard/customers", label: "Customers", Icon: IconUsers },
  { href: "/dashboard/sales", label: "Sales", Icon: IconCoins, tab: true },
  { href: "/dashboard/report", label: "Report", Icon: IconChart },
  { href: "/dashboard/links", label: "Links", Icon: IconLink, tab: true },
  { href: "/dashboard/settings", label: "Settings", Icon: IconGear },
];

export function SideNav() {
  const path = usePathname();
  return (
    <nav className="space-y-1">
      {items.map(({ href, label, Icon, exact, ai }) => {
        const active = exact ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] transition ${active ? "bg-white font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.05),0_1px_3px_rgba(0,0,0,.06)]" : "text-ink-2 hover:bg-black/[.04] hover:text-ink"}`}>
            <Icon className={ai ? "text-violet" : active ? "text-brand" : "text-muted group-hover:text-ink-2"} /> {label}
            {ai && <span className="ml-auto rounded-full bg-gradient-to-r from-[#7b61ff] to-[#0a84ff] px-1.5 py-px text-[10px] font-semibold text-white">AI</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="lg fixed inset-x-3 bottom-3 z-40 rounded-[26px] pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="grid grid-cols-5">
        {items.filter((x) => x.tab).map(({ href, label, short, Icon, exact }) => {
          const active = exact ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href} className={`relative flex h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] ${active ? "font-medium text-ink" : "text-muted"}`}>
              {active && <span className="absolute inset-x-2 inset-y-1.5 -z-10 rounded-[20px] bg-white/80 shadow-sm" />}
              <Icon className={active ? "text-brand" : ""} /> {short ?? label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
