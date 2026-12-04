"use client";
import { useEffect, useId, useState } from "react";
import { LiquidLight } from "./liquid-light";

/** Knotfy's verified seal: a scalloped emerald rosette with a light sweep, and a crisp white tick. */
export function VerifiedSeal({ size = 22, shine = true }: { size?: number; shine?: boolean }) {
  const id = useId().replace(/:/g, "");
  // 12 scallops around the circle.
  const pts: string[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 10.1 : 11.6;
    pts.push(`${(12 + Math.cos(a) * r).toFixed(2)},${(12 + Math.sin(a) * r).toFixed(2)}`);
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0 drop-shadow-[0_2px_6px_rgba(0,168,90,.45)]">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5ef0a8" />
          <stop offset=".45" stopColor="#00c46a" />
          <stop offset="1" stopColor="#04784a" />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`c${id}`}><polygon points={pts.join(" ")} /></clipPath>
      </defs>
      <polygon points={pts.join(" ")} fill={`url(#g${id})`} strokeLinejoin="round" stroke="#ffffff" strokeOpacity=".35" strokeWidth=".6" />
      <circle cx="12" cy="12" r="7.6" fill="none" stroke="#ffffff" strokeOpacity=".28" strokeWidth=".7" />
      {shine && <rect x="-10" y="-2" width="7" height="28" fill={`url(#s${id})`} clipPath={`url(#c${id})`} transform="rotate(20 12 12)" className="kn-seal-sweep" />}
      <path d="m7.6 12.3 2.9 2.9 5.9-6.1" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The seal beside the seller's name. Tapping it opens a card that says what Knotfy checked, so a buyer
 * who has never heard of Knotfy still understands it at a glance.
 */
export function VerifiedBadge({ seller, since, how }: { seller: string; since: string; how: "admin" | "review" | string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  const lines = how === "review"
    ? ["Identity checked by Knotfy", "Steady sales on Knotfy", "Buyers vouch for them, no complaints"]
    : ["Identity confirmed by the Knotfy team", "A trusted Knotfy seller"];
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${seller} is verified by Knotfy`} className="ml-1.5 inline-flex translate-y-[3px] align-baseline transition active:scale-90">
        <VerifiedSeal size={24} />
      </button>
      <div className={`fixed inset-0 z-50 flex items-end justify-center p-3 transition sm:items-center ${open ? "visible" : "invisible"}`} role="dialog" aria-modal="true" aria-label="Verified by Knotfy">
        <button type="button" aria-label="Close" onClick={() => setOpen(false)} className={`absolute inset-0 bg-black/55 backdrop-blur-[3px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
        <div className={`relative w-full max-w-[380px] overflow-hidden rounded-[30px] text-center text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.7)] transition duration-[420ms] ease-[cubic-bezier(.2,.9,.25,1)] ${open ? "translate-y-0 scale-100 opacity-100" : "translate-y-8 scale-95 opacity-0"}`}>
          <LiquidLight intensity={0.9} />
          <div className="relative px-6 pb-6 pt-8">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white/80">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
            <div className="mx-auto grid h-[84px] w-[84px] place-items-center rounded-full bg-white/[.06] shadow-[inset_0_0_0_1px_rgba(255,255,255,.12),0_0_40px_rgba(46,227,138,.35)]">
              <VerifiedSeal size={58} />
            </div>
            <p className="mt-4 text-[11.5px] font-semibold uppercase tracking-[.22em] text-[#7cf0b4]">Verified by Knotfy</p>
            <h2 className="mt-1.5 text-[22px] font-semibold leading-tight tracking-[-0.02em]">{seller}</h2>
            <ul className="mx-auto mt-4 max-w-[290px] space-y-2.5 text-left">
              {lines.map((l) => (
                <li key={l} className="flex items-center gap-2.5 text-[14px] text-white/85">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#00c46a]/25 text-[#7cf0b4]"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg></span>
                  {l}
                </li>
              ))}
              <li className="flex items-center gap-2.5 text-[14px] text-white/85">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-white/70"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 1.5" /></svg></span>
                On Knotfy since {since}
              </li>
            </ul>
            <p className="mx-auto mt-5 max-w-[300px] text-[12px] leading-relaxed text-white/50">Knotfy checks who a seller is before giving this badge. Still pay only through the seller&apos;s own account details, and never share PINs or passwords.</p>
            <button type="button" onClick={() => setOpen(false)} className="mt-5 h-11 w-full rounded-full bg-white text-[14.5px] font-semibold text-[#0b1a12]">Got it</button>
          </div>
        </div>
      </div>
    </>
  );
}
