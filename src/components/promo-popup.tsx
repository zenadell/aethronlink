"use client";
import { useEffect, useState } from "react";

type P = { id: string; title: string; body: string; ctaLabel: string; hasImage: boolean; delaySec: number; v: number };

/**
 * Knotfy's offer pop-up: a poster that slides in a few seconds after someone arrives, with
 * "View offer" and close. Each offer shows once per visitor; editing it in admin shows it again.
 * ?promo=<id> forces it (admin preview).
 */
export function PromoPopup({ where }: { where: "site" | "dashboard" }) {
  const [p, setP] = useState<P | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true, t: ReturnType<typeof setTimeout> | undefined;
    const force = new URLSearchParams(location.search).get("promo");
    fetch(`/api/promo?where=${where}${force ? `&t=${Date.now()}` : ""}`).then((r) => r.json()).then((x: P | null) => {
      if (!alive || !x) return;
      const key = `kn-promo:${x.id}:${x.v}`;
      if (force !== x.id) { try { if (localStorage.getItem(key)) return; } catch { /* show it */ } }
      t = setTimeout(() => {
        setP(x); setOpen(true);
        try { localStorage.setItem(key, "1"); } catch {}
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
  return (
    <div className={`fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center ${open ? "visible" : "invisible"}`} role="dialog" aria-modal="true" aria-label={p.title}>
      <button type="button" aria-label="Close" onClick={() => setOpen(false)} className={`absolute inset-0 bg-black/55 backdrop-blur-[3px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
      <div className={`relative w-full max-w-[380px] transition duration-[480ms] ease-[cubic-bezier(.2,.9,.25,1)] ${open ? "translate-y-0 scale-100 opacity-100" : "translate-y-10 scale-95 opacity-0"}`}>
        <div className="overflow-hidden rounded-[30px] bg-white shadow-[0_40px_90px_-24px_rgba(0,0,0,.6)]">
          {p.hasImage && /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/promo/${p.id}/image?v=${p.v}`} alt={p.title} className="block aspect-[4/5] w-full bg-[#06140c] object-cover" />}
          <div className="px-5 pb-5 pt-4 text-center">
            {!p.hasImage && <p className="text-[20px] font-semibold leading-tight tracking-[-0.02em] text-ink">{p.title}</p>}
            {!p.hasImage && p.body && <p className="mx-auto mt-1 max-w-[300px] text-[14px] leading-snug text-muted">{p.body}</p>}
            <a href={`/api/promo/${p.id}/go`} className="mt-3.5 flex h-12 items-center justify-center rounded-full bg-[#06140c] text-[15px] font-semibold text-white transition active:scale-[.98]">{p.ctaLabel}</a>
            <button type="button" onClick={() => setOpen(false)} className="mt-1.5 h-9 w-full text-[13.5px] font-medium text-muted">Not now</button>
          </div>
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute -top-3 right-1 grid h-9 w-9 place-items-center rounded-full bg-white text-ink shadow-[0_6px_18px_-6px_rgba(0,0,0,.5)] sm:-right-3">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
    </div>
  );
}
