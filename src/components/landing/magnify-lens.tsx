"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * A glass lens that glides over its content and magnifies what's beneath it.
 * The content is rendered twice: once normally, once scaled and clipped to the lens circle.
 * Follows the pointer on hover; drifts on its own otherwise (and on touch screens).
 */
export function MagnifyLens({ children, zoom = 1.32, size = 168 }: { children: ReactNode; zoom?: number; size?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const lensLayer = useRef<HTMLDivElement>(null);
  const zoomed = useRef<HTMLDivElement>(null);
  const rim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current!, layer = lensLayer.current!, inner = zoomed.current!, ring = rim.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { layer.style.display = ring.style.display = "none"; return; }
    let raf = 0, hovering = false, tx = 0, ty = 0, x = 0, y = 0, t0 = performance.now();
    const R = () => Math.min(size, el.clientWidth * 0.32) / 2;
    const place = () => {
      const r = R();
      layer.style.clipPath = `circle(${r - 1}px at ${x}px ${y}px)`;
      inner.style.transformOrigin = `${x}px ${y}px`;
      ring.style.width = ring.style.height = `${r * 2}px`;
      ring.style.transform = `translate(${x - r}px, ${y - r}px)`;
    };
    const tick = (t: number) => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!hovering) {
        const s = (t - t0) / 1000;
        tx = w * (0.5 + 0.36 * Math.sin(s * 0.42));
        ty = h * (0.5 + 0.28 * Math.sin(s * 0.77 + 1.1));
      }
      x += (tx - x) * 0.09; y += (ty - y) * 0.09;
      place();
      raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      hovering = true; tx = e.clientX - r.left; ty = e.clientY - r.top;
    };
    const leave = () => { hovering = false; t0 = performance.now() - 2000; };
    x = el.clientWidth * 0.5; y = el.clientHeight * 0.5; place();
    // Pause when off screen.
    const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) raf = requestAnimationFrame(tick); });
    io.observe(el);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => { cancelAnimationFrame(raf); io.disconnect(); el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, [size]);

  return (
    <div ref={wrap} className="relative">
      {children}
      <div ref={lensLayer} aria-hidden className="pointer-events-none absolute inset-0 select-none" style={{ clipPath: "circle(0 at 50% 50%)" }}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,#ffffff,#f3f5f7)]" />
        <div ref={zoomed} className="relative" style={{ transform: `scale(${zoom})` }}>{children}</div>
      </div>
      <div ref={rim} aria-hidden className="pointer-events-none absolute left-0 top-0 rounded-full"
        style={{
          boxShadow: "inset 0 2px 1px rgba(255,255,255,1), inset 0 -3px 6px rgba(255,255,255,.7), inset 0 0 0 1.5px rgba(255,255,255,.9), inset 6px 10px 22px -8px rgba(255,255,255,.95), inset -8px -14px 28px -10px rgba(10,159,92,.18), 0 0 0 1px rgba(0,0,0,.06), 0 24px 50px -18px rgba(0,0,0,.35), 0 6px 14px -6px rgba(0,0,0,.18)",
          background: "radial-gradient(circle at 32% 24%, rgba(255,255,255,.55), rgba(255,255,255,0) 38%), radial-gradient(circle at 70% 82%, rgba(255,255,255,.25), rgba(255,255,255,0) 30%)",
        }} />
    </div>
  );
}
