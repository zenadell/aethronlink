"use client";
import { POPUP, usePopupTurn } from "@/lib/popup-queue";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type P = { id: string; title: string; body: string; ctaLabel: string; hasImage: boolean; delaySec: number; v: number };

/**
 * Knotfy's offer pop-up: a poster that slides in a few seconds after someone arrives, with
 * "View offer" and close. Each offer shows once per visitor; editing it in admin shows it again.
 * ?promo=<id> forces it (admin preview).
 */
export function PromoPopup({ where }: { where: "site" | "dashboard" }) {
  const [p, setP] = useState<P | null>(null);
  const [want, setOpen] = useState(false);
  const open = usePopupTurn("promo", want, POPUP.promo); // waits its turn behind other pop-ups
  useEffect(() => {
    let alive = true, t: ReturnType<typeof setTimeout> | undefined;
    const force = new URLSearchParams(location.search).get("promo");
    fetch(`/api/promo?where=${where}${force ? `&t=${Date.now()}` : ""}`).then((r) => r.json()).then((x: P | null) => {
      if (!alive || !x) return;
      const key = `kn-promo:${x.id}:${x.v}`;
      // Calm by design: each offer once per person, and never more than one offer pop-up a day.
      if (force !== x.id) {
        try {
          if (localStorage.getItem(key)) return;
          if (Date.now() - Number(localStorage.getItem("kn-promo:last") || 0) < 864e5) return;
        } catch { /* show it */ }
      }
      t = setTimeout(() => {
        setP(x); setOpen(true);
        try { localStorage.setItem(key, "1"); localStorage.setItem("kn-promo:last", String(Date.now())); } catch {}
        fetch(`/api/promo/${x.id}/go`, { method: "POST" }).catch(() => {});
      }, force === x.id ? 300 : Math.max(1, x.delaySec) * 1000);
    }).catch(() => {});
    return () => { alive = false; if (t) clearTimeout(t); };
  }, [where]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  if (!p) return null;
  return createPortal(
    <div className={`fixed inset-0 z-[1000] flex items-center justify-center p-5 ${open ? "visible" : "invisible"}`} role="dialog" aria-modal="true" aria-label={p.title}>
      <button type="button" aria-label="Close" onClick={() => setOpen(false)} className={`absolute inset-0 bg-[#030805]/70 backdrop-blur-md transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`} />
      <div className={`relative w-full max-w-[340px] transition-all sm:max-w-[380px] duration-[600ms] ease-[cubic-bezier(.16,1,.3,1)] ${open ? "translate-y-0 scale-100 opacity-100" : "translate-y-12 scale-[.96] opacity-0"}`}>
        <div className="overflow-hidden rounded-[32px] bg-[#0b100d] shadow-[0_50px_120px_-30px_rgba(0,0,0,.85),0_0_0_1px_rgba(255,255,255,.08)]">
          {p.hasImage ? (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/promo/${p.id}/image?v=${p.v}`} alt={p.title} className="mx-auto block max-h-[min(56dvh,480px)] w-full object-contain" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0b100d] to-transparent" />
            </div>
          ) : (
            <div className="relative overflow-hidden px-7 pb-2 pt-10 text-center">
              <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(0,196,106,.4),transparent_65%)]" />
              <p className="relative text-[11px] font-semibold uppercase tracking-[.2em] text-[#00c46a]">Knotfy offer</p>
              <p className="relative mt-3 text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] text-white">{p.title}</p>
              {p.body && <p className="relative mx-auto mt-2.5 max-w-[300px] text-[14.5px] leading-relaxed text-white/65">{p.body}</p>}
            </div>
          )}
          <div className="relative px-4 pb-3 pt-2 sm:px-5 sm:pb-4">
            <a href={`/api/promo/${p.id}/go`} className="group flex h-12 items-center justify-center gap-2 rounded-full bg-white text-[15.5px] font-semibold tracking-[-0.01em] text-[#06140c] shadow-[0_10px_30px_-10px_rgba(255,255,255,.35)] transition active:scale-[.98]">
              {p.ctaLabel}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="transition group-hover:translate-x-0.5" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </a>
            <button type="button" onClick={() => setOpen(false)} className="mt-0.5 h-9 w-full text-[13.5px] font-medium text-white/55 transition hover:text-white/80">Not now</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
