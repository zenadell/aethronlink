"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/**
 * Only on the seller's own page, only in the browser they're signed in on (checked on the server
 * against their session): a clear way back to their dashboard. Buyers and other browsers never see it.
 */
export function OwnerBar({ compact = false, floating = false }: { compact?: boolean; floating?: boolean }) {
  // Hidden inside the dashboard's own previews (the page shown in a frame), shown on the real page.
  const [top, setTop] = useState(false);
  useEffect(() => {
    let real = false;
    try { real = window.self === window.top; } catch {}
    setTop(real);
    // On the real page, this bar takes the place of the "Join Knotfy" bar (pointless for the owner).
    const brand = real ? document.getElementById("kn-brand-bar") : null;
    brand?.classList.add("hidden");
    return () => brand?.classList.remove("hidden");
  }, []);
  if (!top) return null;
  // The banner page: a small glass pill in the corner, so the owner sees the page the way buyers do.
  if (floating) return (
    <div className="fixed right-3 top-3 z-40 flex items-center gap-1 rounded-full bg-black/45 p-1 text-white shadow-[0_10px_30px_-14px_rgba(0,0,0,.6)] backdrop-blur-xl">
      <Link href="/dashboard/profile" className="flex h-8 items-center rounded-full px-3 text-[12.5px] font-semibold">Edit page</Link>
      <Link href="/dashboard" aria-label="My dashboard" className="flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[12.5px] font-semibold text-[#0b1a12]">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
        Dashboard
      </Link>
    </div>
  );
  return (
    <div className="sticky top-0 z-40 px-3 pt-3">
      <div className={`mx-auto flex items-center justify-between gap-3 rounded-full bg-[#0b1a12] py-1.5 pl-4 pr-1.5 text-white shadow-[0_14px_34px_-16px_rgba(0,0,0,.6)] ${compact ? "max-w-[520px]" : "max-w-[480px] lg:max-w-[1180px]"}`}>
        <p className="min-w-0 truncate text-[13px] text-white/75"><span className="font-semibold text-white">Your page</span><span className="hidden min-[420px]:inline"> · only you see this</span></p>
        <div className="flex shrink-0 gap-1.5">
          <Link href="/dashboard/profile" className="hidden h-9 items-center rounded-full bg-white/10 px-3.5 text-[13px] font-semibold min-[400px]:flex">Edit</Link>
          <Link href="/dashboard" className="flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[13.5px] font-semibold text-[#0b1a12]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
            My dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
