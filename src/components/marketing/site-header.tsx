"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo, btn } from "@/components/ui";

export const NAV = [
  ["/product", "Product"],
  ["/agent", "AI agent"],
  ["/ads", "Ads"],
  ["/pricing", "Pricing"],
  ["/blog", "Blog"],
  ["/about", "About"],
] as const;

/** Site header: real pages, not #anchors. A full-screen menu on phones. */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  const on = (h: string) => path === h || path.startsWith(`${h}/`);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5">
      <div className="lg mx-auto flex h-14 max-w-[1080px] items-center justify-between rounded-full pl-4 pr-2">
        <span className="lg-refract absolute inset-0 -z-10 rounded-[inherit]" />
        <Link href="/" aria-label="Knotfy home"><Logo /></Link>
        <nav className="hidden items-center gap-0.5 text-[14px] md:flex">
          {NAV.map(([h, l]) => (
            <Link key={h} href={h} className={`rounded-full px-3.5 py-2 transition ${on(h) ? "bg-black/[.06] font-medium text-ink" : "text-ink-2 hover:bg-black/[.04] hover:text-ink"}`}>{l}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          {signedIn ? (
            <Link href="/dashboard" className={btn("primary", "sm", "!h-10 !px-5")}>Dashboard</Link>
          ) : (
            <>
              <Link href="/login" className="hidden px-3.5 text-[14px] text-ink-2 hover:text-ink sm:block">Sign in</Link>
              <Link href="/signup" className={btn("primary", "sm", "!h-10 !px-5")}>Get started</Link>
            </>
          )}
          <button type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="grid h-10 w-10 place-items-center rounded-full text-ink transition hover:bg-black/[.05] md:hidden">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>{open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
      </div>

      {open && (
        <div className="mx-auto mt-2 max-w-[1080px] overflow-hidden rounded-[24px] bg-white p-2 shadow-[0_0_0_1px_rgba(0,0,0,.06),0_24px_60px_-20px_rgba(0,0,0,.25)] md:hidden">
          {NAV.map(([h, l]) => (
            <Link key={h} href={h} className={`flex items-center justify-between rounded-[16px] px-4 py-3.5 text-[16px] ${on(h) ? "bg-black/[.04] font-semibold text-ink" : "text-ink"}`}>{l}<span className="text-muted">›</span></Link>
          ))}
          {!signedIn && <Link href="/login" className="mt-1 flex items-center justify-between rounded-[16px] px-4 py-3.5 text-[16px] text-ink-2">Sign in<span className="text-muted">›</span></Link>}
        </div>
      )}
    </header>
  );
}
