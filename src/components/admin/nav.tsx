"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const I = (d: string) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const ITEMS = [
  { href: "/admin", label: "Overview", icon: I("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"), exact: true },
  { href: "/admin/launch", label: "Launch", icon: I("M5 15c-1 1-1.5 4-1.5 4s3-.5 4-1.5M9 15l-3-3a12 12 0 0 1 10-8c1 0 2 1 2 2a12 12 0 0 1-8 10zM14.5 9.5h.01") },
  { href: "/admin/campaigns", label: "Campaigns", icon: I("M4 12h3l8-6v12l-8-6M7 12v6M18 9a4 4 0 0 1 0 6") },
  { href: "/admin/google", label: "Google", icon: I("M12 3a9 9 0 1 0 8.5 12H12v-3.5h8.8M3 12h4") },
  { href: "/admin/stuck", label: "Where sellers get stuck", icon: I("M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v5M12 16h.01") },
  { href: "/admin/verify", label: "Verification", icon: I("M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3zM8.5 12l2.5 2.5 4.5-5") },
  { href: "/admin/calls", label: "Call assistant", icon: I("M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z") },
  { href: "/admin/socials", label: "Social checks", icon: I("M9 12l2 2 4-4M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z") },
  { href: "/admin/featured", label: "Featured", icon: I("M12 3l2.6 5.6 6 .7-4.5 4.2 1.2 6L12 16.6 6.7 19.5l1.2-6L3.4 9.3l6-.7zM4 21h16") },
  { href: "/admin/community", label: "Community", icon: I("M17 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-3A3.5 3.5 0 0 0 7 18.5V20M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 19v-1a3 3 0 0 0-2.2-2.9M16 5.2a3 3 0 0 1 0 5.6M4 19v-1a3 3 0 0 1 2.2-2.9M8 5.2a3 3 0 0 0 0 5.6") },
  { href: "/admin/outreach", label: "Outreach", icon: I("M4 6h16v12H4zM4 7l8 6 8-6") },
  { href: "/admin/features", label: "Features", icon: I("M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6") },
  { href: "/admin/users", label: "Users", icon: I("M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.15a3.5 3.5 0 0 1 0 6.7") },
  { href: "/admin/money", label: "Money", icon: I("M12 3v18M16.5 7.5c-1-1.3-2.6-2-4.5-2-2.5 0-4.5 1.3-4.5 3.2 0 4.6 9 2.4 9 7 0 1.9-2 3.3-4.5 3.3-2 0-3.7-.8-4.6-2.2") },
  { href: "/admin/moderation", label: "Moderation", icon: I("M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6zM9 12l2 2 4-4"), badge: "mod" },
  { href: "/admin/boosts", label: "Boosts", icon: I("M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1zM14 8a5 5 0 0 1 0 8M17 5a9 9 0 0 1 0 14"), badge: "boost" },
  { href: "/admin/ads", label: "Ad posters", icon: I("M4 5h16v14H4zM8 9h8M8 12.5h5M15.5 16h.01M4 15l4-3 3 2.5") },
  { href: "/admin/posters", label: "Posters", icon: I("M5 3h14v18H5zM8 7h8M8 11h5M8 17l2.5-3 2 2L15 13l2 4") },
  { href: "/admin/referrals", label: "Referrals", icon: I("M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21a8 8 0 0 1 16 0M19 3v4M17 5h4") },
  { href: "/admin/reviews", label: "Reviews", icon: I("M12 3l2.6 5.6 6 .7-4.5 4.2 1.2 6L12 16.6 6.7 19.5l1.2-6L3.4 9.3l6-.7z") },
  { href: "/admin/promos", label: "Offer pop-ups", icon: I("M4 5h16v11H8l-4 4zM8 9h8M8 12h5") },
  { href: "/admin/marketing", label: "Marketing", icon: I("M4 19V9l8-5 8 5v10M9 19v-5h6v5M4 19h16") },
  { href: "/admin/emails", label: "Emails", icon: I("M4 6h16v12H4zM4 7l8 6 8-6") },
  { href: "/admin/ai-keys", label: "AI keys", icon: I("M15 7a4 4 0 1 1-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0 1 15 7zM16 10h.01") },
  { href: "/admin/ai", label: "AI assistant", icon: I("M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"), ai: true },
  { href: "/admin/logs", label: "Logs", icon: I("M4 5h16v14H4zM7 9l3 3-3 3M12 15h5") },
  { href: "/admin/audit", label: "Audit log", icon: I("M9 5h10M9 12h10M9 19h10M5 5h.01M5 12h.01M5 19h.01") },
];

export function AdminNav({ counts, onPick }: { counts: { mod: number; boost: number }; onPick?: () => void }) {
  const path = usePathname();
  return (
    <nav className="space-y-0.5">
      {ITEMS.map((it) => {
        const on = it.exact ? path === it.href : path === it.href || path.startsWith(`${it.href}/`);
        const n = it.badge ? counts[it.badge as "mod" | "boost"] : 0;
        return (
          <Link key={it.href} href={it.href} onClick={onPick} className={`group flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] transition ${on ? "bg-white font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.05),0_1px_3px_rgba(0,0,0,.06)]" : "text-ink-2 hover:bg-black/[.04] hover:text-ink"}`}>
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

const isOn = (path: string, it: (typeof ITEMS)[number]) => (it.exact ? path === it.href : path === it.href || path.startsWith(`${it.href}/`));

/**
 * Phones: a menu button that opens every admin page (the same list as the laptop sidebar), plus a
 * strip of all the pages under the header, scrolled so the open one is in view.
 */
export function AdminMobileNav({ counts, email }: { counts: { mod: number; boost: number }; email: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => setMounted(true), []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { const s = strip.current, on = s?.querySelector<HTMLElement>("[data-on]"); if (s && on) s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2; }, [path, mounted]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  const total = counts.mod + counts.boost;
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Open the admin menu" className="relative grid h-9 w-9 place-items-center rounded-full bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08)]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        {total > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#ff3b30] ring-2 ring-white" />}
      </button>
      {mounted && createPortal(
        <div ref={strip} className="fixed inset-x-0 top-14 z-30 flex gap-1 overflow-x-auto border-b border-white/60 bg-white/70 px-3 py-2 text-[13px] backdrop-blur-2xl [scrollbar-width:none] lg:hidden">
          {ITEMS.map((it) => { const on = isOn(path, it); return <Link key={it.href} href={it.href} data-on={on || undefined} className={`whitespace-nowrap rounded-full px-3 py-1 ${on ? "bg-ink font-medium text-white" : "text-ink-2"}`}>{it.label}</Link>; })}
        </div>, document.body)}
      {mounted && open && createPortal(
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button aria-label="Close the menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-[320px] flex-col overflow-y-auto bg-[#f7f7f8] px-3.5 pb-6 pt-5 shadow-2xl">
            <div className="flex items-center justify-between px-2">
              <span className="rounded-full bg-ink px-2 py-0.5 text-[10.5px] font-semibold text-white">ADMIN</span>
              <button onClick={() => setOpen(false)} aria-label="Close the menu" className="grid h-9 w-9 place-items-center rounded-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,.08)]"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
            </div>
            <form action="/admin/users" className="mx-1 mt-4">
              <input name="q" placeholder="Search users…" aria-label="Search users" className="h-11 w-full rounded-xl bg-white px-3.5 text-[16px] shadow-[0_0_0_1px_rgba(0,0,0,.07)] outline-none placeholder:text-faint focus:shadow-[0_0_0_1.5px_var(--brand)]" />
            </form>
            <div className="mt-4"><AdminNav counts={counts} onPick={() => setOpen(false)} /></div>
            <div className="mt-auto space-y-2 px-1 pt-6">
              <Link href="/dashboard" className="flex h-11 items-center justify-center rounded-xl bg-white text-[14px] font-medium text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">← My seller dashboard</Link>
              <p className="truncate px-2 text-[12px] text-muted">{email}</p>
            </div>
          </div>
        </div>, document.body)}
    </>
  );
}
