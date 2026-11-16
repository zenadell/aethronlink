"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** 0 → 1 as the element travels through the viewport. Uses scroll events (no rAF) so it also works in background tabs. */
function useProgress<T extends HTMLElement>(start = 0.9, end = 0.25) {
  const ref = useRef<T>(null);
  const [p, setP] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const calc = () => {
      const r = el.getBoundingClientRect(), vh = innerHeight;
      const v = (vh * start - r.top) / (vh * (start - end));
      setP(Math.max(0, Math.min(1, v)));
    };
    calc();
    addEventListener("scroll", calc, { passive: true });
    addEventListener("resize", calc);
    return () => { removeEventListener("scroll", calc); removeEventListener("resize", calc); };
  }, [start, end]);
  return [ref, p] as const;
}

/** Apple-style “magnify”: the product grows and settles as you scroll to it. */
export function ScrollScale({ children, from = 0.84, className = "" }: { children: ReactNode; from?: number; className?: string }) {
  const [ref, p] = useProgress<HTMLDivElement>(1, 0.35);
  const e = 1 - Math.pow(1 - p, 3);
  return (
    <div ref={ref} className={className} style={{ perspective: "1600px" }}>
      <div style={{ transform: `scale(${from + (1 - from) * e}) rotateX(${(1 - e) * 14}deg) translateY(${(1 - e) * 40}px)`, transformOrigin: "50% 0%", opacity: 0.35 + 0.65 * e, willChange: "transform" }}>
        {children}
      </div>
    </div>
  );
}

/** Words fill in from grey to ink as the paragraph scrolls through. */
export function ScrollWords({ text, accent = [], className = "" }: { text: string; accent?: string[]; className?: string }) {
  const [ref, p] = useProgress<HTMLParagraphElement>(0.85, 0.35);
  const words = text.split(" ");
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => {
        const on = p * words.length > i;
        const isAccent = accent.some((a) => w.toLowerCase().includes(a));
        return (
          <span key={i} className="transition-colors duration-300" style={{ color: on ? (isAccent ? "var(--brand)" : "var(--ink)") : "rgba(0,0,0,.16)" }}>
            {w}{" "}
          </span>
        );
      })}
    </p>
  );
}

/** Gentle vertical parallax. */
export function Parallax({ children, speed = 0.12, className = "" }: { children: ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [y, setY] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const calc = () => { const r = el.getBoundingClientRect(); setY((r.top + r.height / 2 - innerHeight / 2) * -speed); };
    calc();
    addEventListener("scroll", calc, { passive: true });
    return () => removeEventListener("scroll", calc);
  }, [speed]);
  return <div ref={ref} className={className} style={{ transform: `translate3d(0, ${y}px, 0)` }}>{children}</div>;
}
