"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const I = (d: string) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const ITEMS = [
  { href: "/admin", label: "Overview", icon: I("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"), exact: true },
  { href: "/admin/users", label: "Users", icon: I("M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.15a3.5 3.5 0 0 1 0 6.7") },
  { href: "/admin/money", label: "Money", icon: I("M12 3v18M16.5 7.5c-1-1.3-2.6-2-4.5-2-2.5 0-4.5 1.3-4.5 3.2 0 4.6 9 2.4 9 7 0 1.9-2 3.3-4.5 3.3-2 0-3.7-.8-4.6-2.2") },
  { href: "/admin/moderation", label: "Moderation", icon: I("M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6zM9 12l2 2 4-4"), badge: "mod" },
  { href: "/admin/boosts", label: "Boosts", icon: I("M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1zM14 8a5 5 0 0 1 0 8M17 5a9 9 0 0 1 0 14"), badge: "boost" },
  { href: "/admin/posters", label: "Posters", icon: I("M5 3h14v18H5zM8 7h8M8 11h5M8 17l2.5-3 2 2L15 13l2 4") },
  { href: "/admin/reviews", label: "Reviews", icon: I("M12 3l2.6 5.6 6 .7-4.5 4.2 1.2 6L12 16.6 6.7 19.5l1.2-6L3.4 9.3l6-.7z") },
  { href: "/admin/marketing", label: "Marketing", icon: I("M4 19V9l8-5 8 5v10M9 19v-5h6v5M4 19h16") },
  { href: "/admin/emails", label: "Emails", icon: I("M4 6h16v12H4zM4 7l8 6 8-6") },
  { href: "/admin/ai-keys", label: "AI keys", icon: I("M15 7a4 4 0 1 1-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0 1 15 7zM16 10h.01") },
  { href: "/admin/ai", label: "AI assistant", icon: I("M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"), ai: true },
  { href: "/admin/logs", label: "Logs", icon: I("M4 5h16v14H4zM7 9l3 3-3 3M12 15h5") },
  { href: "/admin/audit", label: "Audit log", icon: I("M9 5h10M9 12h10M9 19h10M5 5h.01M5 12h.01M5 19h.01") },
];

export function AdminNav({ counts }: { counts: { mod: number; boost: number } }) {
  const path = usePathname();
  return (
    <nav className="space-y-0.5">
      {ITEMS.map((it) => {
        const on = it.exact ? path === it.href : path === it.href || path.startsWith(`${it.href}/`);
        const n = it.badge ? counts[it.badge as "mod" | "boost"] : 0;
        return (
          <Link key={it.href} href={it.href} className={`group flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] transition ${on ? "bg-white font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.05),0_1px_3px_rgba(0,0,0,.06)]" : "text-ink-2 hover:bg-black/[.04] hover:text-ink"}`}>
            <span className={it.ai ? "text-violet" : on ? "text-brand" : "text-muted group-hover:text-ink-2"}>{it.icon}</span>
            {it.label}
            {n > 0 && <span className="ml-auto rounded-full bg-[#ff3b30] px-1.5 text-[11px] font-semibold leading-[18px] text-white">{n}</span>}
            {it.ai && <span className="ml-auto rounded-full bg-gradient-to-r from-[#7b61ff] to-[#0a84ff] px-1.5 py-px text-[10px] font-semibold text-white">AI</span>}
          </Link>
        );
      })}
    </nav>
  );
}
