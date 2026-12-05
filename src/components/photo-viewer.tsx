"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type ViewerPhoto = { id: string; name: string | null; price: string | null; href: string | null };

/**
 * The seller's photos on their page. Tapping one opens it in the same elegant card as the announcement
 * pop-up: the whole photo (never cropped), its name and price, swipe or arrows to the next, and a
 * button to order it on WhatsApp. Not a plain enlargement.
 */
export function PhotoGallery({ photos, seller, logo, cta, chatHref }: { photos: ViewerPhoto[]; seller: string; logo: string | null; cta: string; chatHref: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  const strip = useRef<HTMLDivElement>(null);

  const go = useCallback((i: number) => {
    const el = strip.current;
    if (!el) return;
    const n = Math.max(0, Math.min(photos.length - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  }, [photos.length]);

  useEffect(() => {
    if (open == null) return;
    setAt(open);
    requestAnimationFrame(() => { const el = strip.current; if (el) el.scrollLeft = open * el.clientWidth; });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go((strip.current ? Math.round(strip.current.scrollLeft / strip.current.clientWidth) : 0) + 1);
      if (e.key === "ArrowLeft") go((strip.current ? Math.round(strip.current.scrollLeft / strip.current.clientWidth) : 0) - 1);
    };
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [open, go]);

  const cur = photos[at];
  const ask = cur?.name ? `${chatHref}${chatHref.includes("?") ? "&" : "?"}item=${encodeURIComponent(cur.name)}` : chatHref;

  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5">
        {photos.map((p, i) => (
          <button key={p.id} type="button" onClick={() => setOpen(i)} className="block self-start text-left transition active:scale-[.985]" aria-label={p.name ? `View ${p.name}` : "View photo"}>
            <div className="aspect-[4/5] overflow-hidden rounded-[20px] bg-black/[.04] shadow-[0_0_0_1px_var(--pg-line)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photo/${p.id}`} alt={p.name ? `${p.name} from ${seller}` : `From ${seller}`} loading="lazy" className="h-full w-full object-cover" />
            </div>
            {p.name && (
              <div className="px-1 pt-2">
                <p className="truncate text-[13.5px] font-medium text-[var(--pg-ink)]">{p.name}</p>
                {p.price && <p className="mt-1 inline-block rounded-full bg-[var(--pg-soft)] px-2.5 py-0.5 text-[12.5px] font-semibold text-[var(--pg-accent-ink)]">{p.price}</p>}
              </div>
            )}
          </button>
        ))}
      </div>

      <div className={`fixed inset-0 z-50 flex items-end justify-center p-3 transition sm:items-center ${open != null ? "visible" : "invisible"}`} role="dialog" aria-modal="true" aria-label={cur?.name || "Photo"}>
        <button type="button" aria-label="Close" onClick={() => setOpen(null)} className={`absolute inset-0 bg-black/55 backdrop-blur-[3px] transition-opacity duration-300 ${open != null ? "opacity-100" : "opacity-0"}`} />
        <div className={`relative w-full max-w-[420px] overflow-hidden rounded-[30px] shadow-[0_30px_80px_-20px_rgba(0,0,0,.6)] transition duration-[420ms] ease-[cubic-bezier(.2,.9,.25,1)] ${open != null ? "translate-y-0 scale-100 opacity-100" : "translate-y-8 scale-95 opacity-0"}`} style={{ background: "var(--pg-popup)" }}>
          <div className="flex items-center gap-2.5 px-4 pb-3 pt-4" style={{ background: "linear-gradient(180deg, var(--pg-soft) 0%, transparent 100%)" }}>
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)" }}>
              {logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt="" className="h-full w-full object-cover" /> : <span className="text-[14px] font-semibold">{seller.slice(0, 1).toUpperCase()}</span>}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold uppercase tracking-[.14em] text-[var(--pg-accent-ink)]">{seller}</p>
              <p className="text-[12px] text-[var(--pg-muted)]">{photos.length > 1 ? `${at + 1} of ${photos.length}` : "Photo"}</p>
            </div>
            <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full bg-black/[.06] text-[var(--pg-ink-2)]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>

          <div className="relative px-3">
            <div ref={strip} onScroll={(e) => { const el = e.currentTarget; setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}
              className="flex snap-x snap-mandatory overflow-x-auto rounded-[22px] bg-black/[.04] [scrollbar-width:none]">
              {photos.map((p) => (
                <div key={p.id} className="grid h-[min(62vh,520px)] w-full shrink-0 snap-center place-items-center">
                  {/* The whole photo, never cropped. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photo/${p.id}`} alt={p.name || `From ${seller}`} loading="lazy" className="max-h-full max-w-full object-contain" />
                </div>
              ))}
            </div>
            {photos.length > 1 && (
              <>
                <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Previous photo" className="absolute left-5 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#111] shadow-md backdrop-blur transition disabled:opacity-0 sm:grid">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 6-6 6 6 6" /></svg>
                </button>
                <button type="button" onClick={() => go(at + 1)} disabled={at === photos.length - 1} aria-label="Next photo" className="absolute right-5 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#111] shadow-md backdrop-blur transition disabled:opacity-0 sm:grid">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
                </button>
                <div className="mt-2.5 flex justify-center gap-1.5">
                  {photos.map((p, i) => <span key={p.id} className={`h-1.5 rounded-full transition-all ${i === at ? "w-5 bg-[var(--pg-accent)]" : "w-1.5 bg-[var(--pg-line)]"}`} />)}
                </div>
              </>
            )}
          </div>

          <div className="px-5 pb-5 pt-3 text-center">
            {cur?.name ? (
              <>
                <h2 className="text-[19px] font-semibold leading-tight tracking-[-0.01em] text-[var(--pg-ink)]">{cur.name}</h2>
                {cur.price && <p className="mt-1 text-[16px] font-semibold text-[var(--pg-accent-ink)]">{cur.price}</p>}
              </>
            ) : <p className="text-[14px] text-[var(--pg-muted)]">From {seller}</p>}
            <a href={ask} className="mt-4 flex h-12 w-full items-center justify-center rounded-[var(--pg-radius)] text-[15px] font-semibold shadow-[var(--pg-btn-shadow)] transition active:scale-[.98]" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)" }}>{cur?.name ? `Ask about this` : cta}</a>
            {cur?.href && <a href={cur.href} className="mt-2 flex h-10 w-full items-center justify-center text-[13.5px] font-medium text-[var(--pg-ink-2)]">See full details</a>}
          </div>
        </div>
      </div>
    </>
  );
}
