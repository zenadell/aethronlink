"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChart, IconCoins, IconGear, IconGift, IconHome, IconLink, IconMegaphone, IconProfile, IconSpark, IconUsers } from "./icons";
import { LinkPending } from "./nav-pending";
import { NAV_GROUPS } from "./nav-groups";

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

/** "New" for a feature switched on in the last 14 days, until this seller opens it. fresh = ["/dashboard/x|<onAt>"]. */
function useFresh(fresh: string[], path: string) {
  const [seen, setSeen] = useState<string[]>([]);
  useEffect(() => { try { setSeen(JSON.parse(localStorage.getItem("kn-seen-new") || "[]")); } catch {} }, []);
  useEffect(() => {
    const hit = fresh.find((f) => path.startsWith(f.split("|")[0]));
    if (hit && !seen.includes(hit)) { const n = [...seen, hit]; setSeen(n); try { localStorage.setItem("kn-seen-new", JSON.stringify(n.slice(-50))); } catch {} }
  }, [path, fresh, seen]);
  return (href: string) => fresh.some((f) => f.split("|")[0] === href && !seen.includes(f));
}
const NewBadge = () => <span className="ml-auto rounded-full bg-[#00c46a] px-1.5 py-px text-[10px] font-semibold text-[#04120a]">New</span>;

const isActive = (path: string, href: string, exact?: boolean) => (exact ? path === href : path.startsWith(href));

/** Laptop sidebar: the same groups as the phone menu (nav-groups), compact, with the plain-words hint on hover. */
export function SideNav({ hide = [], fresh = [], slug = null }: { hide?: string[]; fresh?: string[]; slug?: string | null }) {
  const path = usePathname();
  const isNew = useFresh(fresh, path);
  return (
    <div className="space-y-3">
      {NAV_GROUPS.map((g) => {
        const list = g.items.filter((it) => !hide.includes(it.href) && (it.href !== "@mypage" || slug));
        if (!list.length) return null;
        return (
          <div key={g.key}>
            <p className="px-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted/80">{g.label}</p>
            <div className="space-y-0.5">
              {list.map(({ href, label, desc, Icon, exact, ai, external }) => {
                const to = href === "@mypage" ? `/p/${slug}` : href;
                const on = !external && isActive(path, href, exact);
                return (
                  <Link key={href} href={to} target={external ? "_blank" : undefined} title={desc} className={`flex h-[34px] items-center gap-3 rounded-[11px] px-2.5 text-[13.5px] transition active:scale-[.98] ${on ? "bg-black/[.05] font-medium text-ink" : "text-ink-2 hover:bg-black/[.03] hover:text-ink"}`}>
                    <Icon className={`h-[18px] w-[18px] ${on ? "text-ink" : "text-muted"}`} /> {label}
                    {external && <span className="text-[11px] text-muted">↗</span>}
                    {isNew(href) ? <NewBadge /> : ai && <span className="ml-auto rounded-full bg-[#efeaff] px-1.5 py-px text-[10px] font-semibold text-[#5a3fe0]">AI</span>}
                    <LinkPending dot={!ai} />
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TabBar({ hide = [], fresh = [] }: { hide?: string[]; fresh?: string[] }) {
  const path = usePathname();
  const isNew = useFresh(fresh, path);
  // The tapped tab lights up at once, before its page has arrived, so a tap never feels ignored.
  const [tapped, setTapped] = useState<string | null>(null);
  useEffect(() => { setTapped(null); }, [path]);
  useEffect(() => { if (!tapped) return; const t = setTimeout(() => setTapped(null), 8000); return () => clearTimeout(t); }, [tapped]);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-black/[.07] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="mx-auto flex max-w-md">
        {items.filter((x) => x.tab && !hide.includes(x.href)).map(({ href, label, short, Icon, exact }) => {
          const on = tapped ? tapped === href : isActive(path, href, exact);
          return (
            <Link key={href} href={href} onClick={(e) => { if (path !== href && !e.metaKey && !e.ctrlKey && !e.shiftKey) setTapped(href); }} className={`relative touch-manipulation flex h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[10.5px] transition active:scale-[.96] ${on ? "font-semibold text-ink" : "text-muted"}`}>
              {on && <span className="absolute top-0 h-[2px] w-6 rounded-full bg-ink" />}
              {isNew(href) && <span className="absolute right-[22%] top-2 h-2 w-2 rounded-full bg-[#00c46a] ring-2 ring-white" />}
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
