"use client";
import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";

/** Fades/blurs children in when scrolled into view. */
export function Reveal({ children, delay = 0, className = "", as: Tag = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "section" | "li" }) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let done = false;
    const show = () => { if (done) return; done = true; setShown(true); cleanup(); };
    // Position check doubles as a fallback where IntersectionObserver is throttled (background tabs, old WebViews).
    const check = () => { const r = el.getBoundingClientRect(); if (r.top < innerHeight * 0.92 && r.bottom > 0) show(); };
    const onScroll = () => check();
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) show(); }, { rootMargin: "0px 0px -8% 0px" });
    const cleanup = () => { io.disconnect(); removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); };
    io.observe(el);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    check();
    return cleanup;
  }, []);
  const El = Tag as "div";
  return <El ref={ref as React.Ref<HTMLDivElement>} data-shown={shown} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` } as CSSProperties}>{children}</El>;
}

/** Counts from 0 to `value` when visible. `format` turns the number into display text. */
export function CountUp({ value, format = "plain", prefix = "", suffix = "", duration = 1400, className = "" }: { value: number; format?: "plain" | "compact"; prefix?: string; suffix?: string; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(value); return; }
    let raf = 0, started = false;
    const start = () => {
      if (started) return;
      started = true; cleanup();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / duration);
        setN(value * (1 - Math.pow(1 - p, 4)));
        if (p < 1) raf = requestAnimationFrame(tick); else setN(value);
      };
      raf = requestAnimationFrame(tick);
      // rAF can be paused in background tabs: make sure the final number always lands.
      setTimeout(() => setN(value), duration + 200);
    };
    const check = () => { const r = el.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) start(); };
    const onScroll = () => check();
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) start(); });
    const cleanup = () => { io.disconnect(); removeEventListener("scroll", onScroll); };
    io.observe(el);
    addEventListener("scroll", onScroll, { passive: true });
    check();
    return () => { cleanup(); cancelAnimationFrame(raf); };
  }, [value, duration]);
  const text = format === "compact"
    ? new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: n >= 1e6 ? 2 : 1 }).format(n)
    : Math.round(n).toLocaleString("en");
  return <span ref={ref} className={`tabular ${className}`}>{prefix}{text}{suffix}</span>;
}

/** Tracks the pointer inside every `.spotlight` element on the page (one listener). */
export function SpotlightTracker() {
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.(".spotlight") as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => removeEventListener("pointermove", onMove);
  }, []);
  return null;
}

/** Cycles through items on an interval (for live-feeling demos). */
export function useTicker(length: number, ms = 2200) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % length), ms);
    return () => clearInterval(t);
  }, [length, ms]);
  return i;
}
