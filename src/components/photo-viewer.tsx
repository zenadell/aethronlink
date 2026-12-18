"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** How long each photo stays before the next one slides in, and how long we wait after a buyer lets go. */
const STAY = 5000;
const AFTER_TOUCH = 8000;
const GLIDE = 800;

export type ViewerPhoto = { id: string; name: string | null; price: string | null; href: string | null };

/**
 * The seller's photos on their page. Tapping one opens it in the same elegant card as the announcement
 * pop-up: the whole photo (never cropped), its name and price, swipe or arrows to the next, and a
 * button to order it on WhatsApp. Not a plain enlargement.
 */
export function PhotoGallery({ photos, seller, logo, cta, ctaHref, chatHref }: { photos: ViewerPhoto[]; seller: string; logo: string | null; cta: string; ctaHref: string; chatHref: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  const strip = useRef<HTMLDivElement>(null);

  const row = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const resting = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const glide = useRef(0);
  const again = useRef<(delay: number) => void>(() => {});
  const [focus, setFocus] = useState(0);
  const [fill, setFill] = useState<number | "full" | "empty">("full");
  const [turn, setTurn] = useState(0);
  const inView = useRef(true);
  const held = useRef(false);
  const looking = open != null;

  // The row holds the photos three times over and rests on the middle set, so it never reaches an end: after the
  // last photo comes the first again, both ways. Once it stops outside the middle set it hops one whole set
  // over, onto the very same photo, which nobody can see.
  const loop = photos.length > 1;
  const n = photos.length;
  const stepOf = (el: HTMLElement) => el.children[1].getBoundingClientRect().left - el.children[0].getBoundingClientRect().left;

  // Each card knows how far it is from the middle (--d) and how much in focus it is (--f, 0 to 1). The look is
  // drawn from those two numbers, so a card grows and lights up exactly as fast as the finger moves it.
  const paint = useCallback(() => {
    const el = row.current;
    if (!el || !loop) return;
    const pos = el.scrollLeft / stepOf(el);
    Array.from(el.children).forEach((c, k) => {
      const d = Math.max(-1, Math.min(1, k - pos));
      (c as HTMLElement).style.setProperty("--d", d.toFixed(3));
      (c as HTMLElement).style.setProperty("--f", (1 - Math.abs(d)).toFixed(3));
    });
    setFocus(Math.round(pos) % n);
  }, [loop, n]);

  const settle = useCallback(() => {
    const el = row.current;
    if (!el || !loop || held.current) return;
    const step = stepOf(el), k = Math.round(el.scrollLeft / step);
    if (k < n) el.scrollTo({ left: el.scrollLeft + step * n, behavior: "instant" });
    else if (k >= n * 2) el.scrollTo({ left: el.scrollLeft - step * n, behavior: "instant" });
    paint();
  }, [loop, n, paint]);
  const onRowScroll = () => { paint(); clearTimeout(resting.current); resting.current = setTimeout(settle, 140); };

  const stopGlide = useCallback(() => {
    cancelAnimationFrame(glide.current);
    if (row.current) row.current.style.scrollSnapType = "";
  }, []);

  // The photos slide by themselves while the row is on screen. A finger on them, a mouse over them, keyboard
  // focus, the pop-up, or leaving the tab all stop it. Phones that ask for less motion never get it.
  const arm = useCallback((delay: number) => {
    clearTimeout(timer.current);
    if (!inView.current || held.current || looking || document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setFill("full"); return; }
    setFill(delay);
    setTurn((t) => t + 1);
    timer.current = setTimeout(() => {
      const el = row.current;
      if (!el) return;
      settle();
      setFill("empty");
      const step = stepOf(el), from = el.scrollLeft, to = (Math.round(from / step) + 1) * step, t0 = performance.now();
      el.style.scrollSnapType = "none";
      const frame = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - t0) / GLIDE));
        el.scrollLeft = from + (to - from) * (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
        if (p < 1) glide.current = requestAnimationFrame(frame);
        else { stopGlide(); again.current(STAY); }
      };
      glide.current = requestAnimationFrame(frame);
    }, delay);
  }, [looking, settle, stopGlide]);
  const hold = () => { held.current = true; clearTimeout(timer.current); stopGlide(); setFill("full"); };
  const release = (delay: number) => { held.current = false; onRowScroll(); arm(delay); };

  useEffect(() => {
    const el = row.current;
    if (!el || !loop) return;
    again.current = arm;
    settle();
    const io = new IntersectionObserver(() => { inView.current = true; arm(STAY); }, { threshold: 0 }); // keeps sliding on and off screen: buyers scrolling past catch it moving
    const tab = () => { stopGlide(); arm(STAY); };
    io.observe(el);
    document.addEventListener("visibilitychange", tab);
    window.addEventListener("resize", paint);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", tab); window.removeEventListener("resize", paint); clearTimeout(timer.current); clearTimeout(resting.current); stopGlide(); };
  }, [arm, loop, paint, settle, stopGlide]);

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
  const ask = cur?.name ? `${chatHref}${chatHref.includes("?") ? "&" : "?"}item=${encodeURIComponent(cur.name)}` : ctaHref;

  return (
    <>
      <div className="-mx-5">
      <div
        ref={row} onScroll={onRowScroll}
        onTouchStart={hold} onTouchEnd={() => release(AFTER_TOUCH)} onTouchCancel={() => release(AFTER_TOUCH)}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") hold(); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") release(STAY); }}
        onFocus={(e) => { if (e.target.matches(":focus-visible")) hold(); }} onBlur={() => release(STAY)}
        className={`flex items-start overflow-x-auto overscroll-x-contain pb-9 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${loop ? "snap-x snap-mandatory px-[17%] sm:px-[25%]" : "px-[17%]"}`}>
        {(loop ? [1, 0, 2] : [0]).flatMap((copy) => photos.map((p, i) => (
          <button key={`${p.id}-${copy}`} type="button" onClick={() => setOpen(i)} aria-hidden={copy > 0 || undefined} tabIndex={copy > 0 ? -1 : undefined} className="group w-full shrink-0 snap-center text-left outline-none" aria-label={p.name ? `View ${p.name}` : "View photo"}>
            {/* In focus: full size, lifted, lit. Beside it: smaller, lower, faded and tucked in. */}
            <div className="relative will-change-transform" style={{ transform: "translate3d(calc(var(--d,0) * -3%), calc((1 - var(--f,1)) * 10px - var(--f,1) * 4px), 0) scale(calc(.86 + var(--f,1) * .14))" }}>
              <span aria-hidden className="absolute inset-x-[7%] bottom-0 top-1/2 rounded-[var(--pg-card-radius)] shadow-[0_22px_34px_-8px_rgba(0,0,0,.42)]" style={{ opacity: "var(--f,1)" }} />
              <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--pg-card-radius)] bg-[var(--pg-line)] group-focus-visible:ring-2 group-focus-visible:ring-[var(--pg-accent)]" style={{ opacity: "calc(.5 + var(--f,1) * .5)" }}>
                {/* The photo drifts a little inside its frame as it passes, like looking through a window. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photo/${p.id}`} alt={p.name ? `${p.name} from ${seller}` : `From ${seller}`} loading="lazy" draggable={false} className="h-full w-full object-cover" style={{ transform: "translate3d(calc(var(--d,0) * -3.5%), 0, 0) scale(1.08)" }} />
              </div>
            </div>
            {p.name && (
              <div className="px-1 pt-4 text-center" style={{ opacity: "calc(var(--f,1) * var(--f,1))", transform: "translate3d(0, calc((1 - var(--f,1)) * 8px), 0)" }}>
                <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[var(--pg-ink)]">{p.name}</p>
                {p.price && <p className="mt-0.5 text-[14px] font-medium text-[var(--pg-accent-ink)]">{p.price}</p>}
              </div>
            )}
          </button>
        )))}
      </div>
      {loop && (
        <div aria-hidden className="-mt-4 flex justify-center gap-1.5">
          {photos.map((p, i) => (
            <span key={p.id} className={`h-1.5 overflow-hidden rounded-full bg-[var(--pg-line)] transition-[width] duration-500 ease-[cubic-bezier(.2,.9,.25,1)] ${i === focus ? "w-7" : "w-1.5"}`}>
              {i === focus && fill !== "empty" && <span key={turn} className="block h-full w-full origin-left rounded-full bg-[var(--pg-accent)]" style={fill === "full" ? undefined : { animation: `pg-fill ${fill}ms linear both` }} />}
            </span>
          ))}
        </div>
      )}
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
              {photos.map((p, i) => (
                <div key={p.id} className="relative grid h-[clamp(180px,calc(100svh-330px),520px)] w-full shrink-0 snap-center place-items-center overflow-hidden">
                  {/* A soft copy of the same photo fills the box, so every photo looks the same size. */}
                  {looking && Math.abs(i - at) < 2 && <img src={`/api/photo/${p.id}`} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-2xl" />}
                  {/* The whole photo, never cropped. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photo/${p.id}`} alt={p.name || `From ${seller}`} loading="lazy" className="absolute inset-0 h-full w-full object-contain" />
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
            {/* Every caption sits in the same spot, so the card is always as tall as the longest one and never jumps. */}
            <div className="grid items-center">
              {photos.map((p, i) => (
                <div key={p.id} aria-hidden={i !== at} className={`[grid-area:1/1] ${i === at ? "" : "invisible"}`}>
                  {p.name ? (
                    <>
                      <h2 className="text-[19px] font-semibold leading-tight tracking-[-0.01em] text-[var(--pg-ink)]">{p.name}</h2>
                      {p.price && <p className="mt-1 text-[16px] font-semibold text-[var(--pg-accent-ink)]">{p.price}</p>}
                    </>
                  ) : <p className="text-[14px] text-[var(--pg-muted)]">From {seller}</p>}
                </div>
              ))}
            </div>
            <a href={ask} className="mt-4 flex h-12 w-full items-center justify-center rounded-[var(--pg-radius)] text-[15px] font-semibold shadow-[var(--pg-btn-shadow)] transition active:scale-[.98]" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)" }}>{cur?.name ? `Ask about this` : cta}</a>
            {photos.some((p) => p.href) && <a href={cur?.href ?? undefined} aria-hidden={!cur?.href} className={`${cur?.href ? "" : "invisible "}mt-2 flex h-10 w-full items-center justify-center text-[13.5px] font-medium text-[var(--pg-ink-2)]`}>See full details</a>}
          </div>
        </div>
      </div>
    </>
  );
}
