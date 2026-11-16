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
    <nav className="space-y-0.5">
      {items.map(({ href, label, Icon, exact }) => {
        const active = exact ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[14px] transition ${active ? "bg-surface font-medium text-ink shadow-[0_1px_2px_rgba(12,19,16,.06)] ring-1 ring-line" : "text-ink-2 hover:bg-sunken"}`}>
            <Icon className={active ? "text-brand" : "text-muted"} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4">
        {items.map(({ href, label, Icon, exact }) => {
          const active = exact ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href} className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${active ? "font-medium text-ink" : "text-muted"}`}>
              <Icon className={active ? "text-brand" : ""} /> {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
