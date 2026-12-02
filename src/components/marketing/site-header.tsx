"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo, btn } from "@/components/ui";
import { LinkPending } from "@/components/nav-pending";

export const NAV = [
  ["/product", "Product"],
  ["/agent", "AI assistant"],
  ["/ads", "Ads"],
  ["/pricing", "Pricing"],
  ["/blog", "Blog"],
  ["/about", "About"],
] as const;

/**
 * Site header: real pages, not #anchors, and a full menu on phones.
 * Morphs with scroll: while scrolling down it folds into a compact pill so it stays out of the way;
 * scrolling up, stopping, or reaching the top opens it back to full size.
 */
export function SiteHeader() {
  const path = usePathname();
  // Read in the browser from a plain "signed in" hint cookie, so the page itself can stay static.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => setSignedIn(/(?:^|;\s*)al_in=1/.test(document.cookie)), []);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  const on = (h: string) => path === h || path.startsWith(`${h}/`);

  const [compact, setCompact] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      const y = window.scrollY, d = y - last;
      last = y;
      clearTimeout(idle);
      if (y < 80) return setCompact(false);
      if (d > 3) setCompact(true);
      else if (d < -3) setCompact(false);
      idle = setTimeout(() => setCompact(false), 700); // stopped scrolling: open back up
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); clearTimeout(idle); };
  }, []);
  const small = compact && !open;
  const ease = "duration-[650ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none";

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5" onFocusCapture={() => setCompact(false)}>
      <div className={`lg mx-auto flex items-center justify-between rounded-full pr-2 transition-[max-width,height,padding,box-shadow] ${ease} ${small ? "h-12 max-w-[420px] pl-3 shadow-[0_12px_40px_-18px_rgba(0,0,0,.35)]" : "h-14 max-w-[1080px] pl-4"}`}>
        <span className="lg-refract absolute inset-0 -z-10 rounded-[inherit]" />
        <Link href="/" aria-label="Knotfy home"><Logo /></Link>
        <nav aria-hidden={small} className={`hidden items-center gap-0.5 overflow-hidden whitespace-nowrap text-[14px] transition-[max-width,opacity,filter] md:flex ${ease} ${small ? "pointer-events-none max-w-0 opacity-0 blur-[2px]" : "max-w-[640px] opacity-100"}`}>
          {NAV.map(([h, l]) => (
            <Link key={h} href={h} className={`rounded-full px-3.5 py-2 transition ${on(h) ? "bg-black/[.06] font-medium text-ink" : "text-ink-2 hover:bg-black/[.04] hover:text-ink"}`}>{l}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          {signedIn ? (
            <Link href="/dashboard" className={btn("primary", "sm", "!h-10 !px-5")}>Dashboard<LinkPending dot /></Link>
          ) : (
            <>
              <Link href="/login" className={`hidden overflow-hidden whitespace-nowrap text-[14px] text-ink-2 transition-[max-width,opacity,padding] hover:text-ink sm:block ${ease} ${small ? "max-w-0 px-0 opacity-0" : "max-w-[100px] px-3.5 opacity-100"}`}>Sign in<LinkPending /></Link>
              <Link href="/signup" className={btn("primary", "sm", "!h-10 !px-5")}>Get started<LinkPending dot /></Link>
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
