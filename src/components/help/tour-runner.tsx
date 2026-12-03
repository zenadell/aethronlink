"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { TOURS, type TourKey } from "@/lib/tours";

/**
 * Runs a "show me" walk-through: dims the page softly, cuts a glowing window around the exact button,
 * and explains it in a calm dark card (step x of y, Back / Next). Steps can live on other pages: the
 * runner opens the page, waits for the button, scrolls to it and carries on. The tour survives page
 * changes (session storage) and steps aside if the button isn't on this screen.
 */
type Active = { key: TourKey; i: number };
const STORE = "kn-tour";

function findTarget(target: string): HTMLElement | null {
  if (target.startsWith("guide:")) {
    const el = document.getElementById(`guide-${target.slice(6)}`);
    if (!el) return null;
    return (el.childElementCount === 0 && el.nextElementSibling ? el.nextElementSibling : el) as HTMLElement;
  }
  const all = [...document.querySelectorAll<HTMLElement>(`[data-tour="${target.slice(5)}"]`)];
  return all.find((e) => e.offsetParent !== null && e.getBoundingClientRect().width > 0) ?? null;
}

export function TourRunner() {
  const router = useRouter();
  const path = usePathname();
  const [active, setActive] = useState<Active | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [missing, setMissing] = useState(false);
  const [mounted, setMounted] = useState(false);
  const raf = useRef(0);

  const save = (a: Active | null) => { try { a ? sessionStorage.setItem(STORE, JSON.stringify(a)) : sessionStorage.removeItem(STORE); } catch {} setActive(a); };
  useEffect(() => {
    setMounted(true);
    try { const s = sessionStorage.getItem(STORE); if (s) setActive(JSON.parse(s)); } catch {}
    const start = (e: Event) => { const key = (e as CustomEvent<{ key: TourKey }>).detail?.key; if (key && TOURS[key]) save({ key, i: 0 }); };
    window.addEventListener("kn-tour", start);
    return () => window.removeEventListener("kn-tour", start);
  }, []);

  const tour = active ? TOURS[active.key] : null;
  const step = tour && active ? tour.steps[active.i] : null;

  // Go to the step's page if we're elsewhere.
  useEffect(() => {
    if (!step) return;
    const want = step.path.split("?")[0];
    if (path !== want) router.push(step.path);
  }, [step, path, router]);

  // Find the button (it may take a moment to appear), bring it into view, and follow it as the page moves.
  useEffect(() => {
    setRect(null); setMissing(false);
    if (!step || path !== step.path.split("?")[0]) return;
    let tries = 0, el: HTMLElement | null = null, stop = false;
    const look = () => {
      if (stop) return;
      el = findTarget(step.target);
      if (!el) { if (++tries > 40) { setMissing(true); return; } setTimeout(look, 150); return; }
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      // Tapping the highlighted button itself carries the walk-through on, so they never need to find "Next".
      if (step.target.startsWith("tour:")) {
        const hit = el;
        hit.addEventListener("click", () => { if (!stop) setTimeout(() => window.dispatchEvent(new Event("kn-tour-tapped")), 250); }, { once: true });
      }
      const follow = () => { if (stop || !el) return; setRect(el.getBoundingClientRect()); raf.current = requestAnimationFrame(follow); };
      setTimeout(follow, 350);
    };
    look();
    return () => { stop = true; cancelAnimationFrame(raf.current); };
  }, [step, path]);

  const go = useCallback((d: number) => {
    if (!active || !tour) return;
    const i = active.i + d;
    if (i < 0) return;
    if (i >= tour.steps.length) { save(null); return; }
    save({ key: active.key, i });
  }, [active, tour]);

  useEffect(() => {
    if (!active) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") save(null); if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
    const n = () => go(1);
    // A tap on the highlighted button moves on, except on the last step, where the card's words still matter.
    const t = () => { if (tour && active.i < tour.steps.length - 1) go(1); };
    window.addEventListener("keydown", k);
    window.addEventListener("kn-tour-next", n);
    window.addEventListener("kn-tour-tapped", t);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("kn-tour-next", n); window.removeEventListener("kn-tour-tapped", t); };
  }, [active, go, tour]);

  if (!mounted || !active || !tour || !step) return null;
  const pad = 8;
  const box = rect ? { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 } : null;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  // The card sits below the button if there's room, otherwise above; on phones it spans the width.
  const below = box ? box.top + box.height + 230 < vh : true;
  const cardTop = box ? (below ? box.top + box.height + 14 : Math.max(12, box.top - 14)) : vh / 2;
  const last = active.i === tour.steps.length - 1;

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[95]" aria-live="polite">
      {box ? (
        <div aria-hidden className="kn-tour-hole pointer-events-none fixed rounded-[18px] transition-all duration-300 ease-[cubic-bezier(.2,.9,.25,1)]" style={box} />
      ) : (
        <div aria-hidden className="pointer-events-none fixed inset-0 bg-[#06100b]/55" />
      )}
      <div role="dialog" aria-label={`${tour.title}: step ${active.i + 1} of ${tour.steps.length}`}
        className={`kn-pop pointer-events-auto fixed left-1/2 w-[min(92vw,380px)] -translate-x-1/2 ${box && !below ? "-translate-y-full" : box ? "" : "-translate-y-1/2"}`}
        style={{ top: cardTop }}>
        <div className="overflow-hidden rounded-[22px] bg-[#0b1a12] text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,.7),0_0_0_1px_rgba(255,255,255,.06)]">
          <div className="flex items-center justify-between gap-3 px-4 pt-3.5">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#5ee39a]">{tour.title}{tour.steps.length > 1 ? ` · ${active.i + 1} of ${tour.steps.length}` : ""}</p>
            <button type="button" onClick={() => save(null)} aria-label="End the walk-through" className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-white/80">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <div className="px-4 pb-4 pt-2">
            <p className="text-[17px] font-semibold leading-snug tracking-[-0.01em]">{step.title}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-white/75">{missing ? `${step.body} (This part isn't on this screen right now. Tap Next to carry on.)` : step.body}</p>
            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="flex gap-1.5" aria-hidden>
                {tour.steps.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === active.i ? "w-5 bg-[#5ee39a]" : i < active.i ? "w-1.5 bg-[#5ee39a]/60" : "w-1.5 bg-white/20"}`} />)}
              </div>
              <div className="flex gap-2">
                {active.i > 0 && <button type="button" onClick={() => go(-1)} className="h-9 rounded-full bg-white/10 px-3.5 text-[13px] font-semibold text-white">Back</button>}
                <button type="button" onClick={() => go(1)} className="h-9 rounded-full bg-white px-4 text-[13px] font-semibold text-[#0b1a12]">{last ? "Done" : "Next"}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
