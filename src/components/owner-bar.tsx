"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/**
 * Only on the seller's own page, only in the browser they're signed in on (checked on the server
 * against their session): a clear way back to their dashboard. Buyers and other browsers never see it.
 */
export function OwnerBar({ compact = false }: { compact?: boolean }) {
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
  return (
    <div className={`fixed left-3 z-40 ${compact ? "top-3" : "bottom-[calc(env(safe-area-inset-bottom)+84px)] lg:bottom-6"}`}>
      <div className="flex items-center gap-1 rounded-full bg-[#0b1a12]/90 p-1 text-white shadow-[0_14px_34px_-14px_rgba(0,0,0,.65)] backdrop-blur-xl">
        <Link href="/dashboard/profile" className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-semibold text-[#0b1a12]">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>
          Edit page
        </Link>
        <Link href="/dashboard" aria-label="My dashboard" title="Only you see this" className="grid h-9 w-9 place-items-center rounded-full text-white/85 hover:bg-white/10">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" /></svg>
        </Link>
      </div>
    </div>
  );
}
