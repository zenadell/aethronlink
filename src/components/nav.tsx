"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChart, IconCoins, IconHome, IconLink } from "./icons";

const items = [
  { href: "/dashboard", label: "Overview", Icon: IconHome, exact: true },
  { href: "/dashboard/links", label: "Links", Icon: IconLink },
  { href: "/dashboard/report", label: "Report", Icon: IconChart },
  { href: "/dashboard/sales", label: "Sales", Icon: IconCoins },
];

export function SideNav() {
  const path = usePathname();
  return (
    <nav className="space-y-1">
      {items.map(({ href, label, Icon, exact }) => {
        const active = exact ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] transition ${active ? "bg-white/[.07] font-medium text-ink shadow-[inset_0_1px_0_rgba(255,255,255,.06)]" : "text-muted hover:bg-white/[.04] hover:text-ink-2"}`}>
            {active && <span className="absolute -left-3 top-2 bottom-2 w-[3px] rounded-r-full bg-gradient-to-b from-signal to-brand shadow-[0_0_12px_rgba(52,211,153,.8)]" />}
            <Icon className={active ? "text-brand" : "text-faint group-hover:text-muted"} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-3 bottom-3 z-40 rounded-[22px] border border-white/10 bg-[#0b100e]/85 pb-[env(safe-area-inset-bottom)] shadow-[0_20px_50px_-10px_rgba(0,0,0,.8)] backdrop-blur-xl lg:hidden">
      <div className="grid grid-cols-4">
        {items.map(({ href, label, Icon, exact }) => {
          const active = exact ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href} className={`relative flex h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] ${active ? "font-medium text-ink" : "text-muted"}`}>
              {active && <span className="absolute top-0 h-[2px] w-8 rounded-b-full bg-gradient-to-r from-signal to-brand shadow-[0_0_10px_rgba(52,211,153,.9)]" />}
              <Icon className={active ? "text-brand" : ""} /> {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
