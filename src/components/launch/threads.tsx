"use client";
import { useEffect, useRef } from "react";

/* ── Light threads: fine green strands that sway like silk and lean toward the cursor ── */
export function Threads() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!; const ctx = c.getContext("2d")!;
    let w = 0, h = 0, raf = 0, t = 0, mx = 0.5, tmx = 0.5, visible = true;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fit = () => { const d = Math.min(2, window.devicePixelRatio || 1); w = c.clientWidth; h = c.clientHeight; c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    // Many fine strands moving together, so they fold like one sheet of silk; light catches the folds.
    const N = 230;
    const draw = () => {
      t += 0.004;
      mx += (tmx - mx) * 0.035;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const band = 0.5 + Math.sin(t * 0.55) * 0.16 + (mx - 0.5) * 0.3;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        const x0 = -w * 0.08 + u * w * 1.16;
        const near = Math.exp(-Math.pow((u - band) / 0.24, 2));
        const fold = Math.pow(Math.max(0, Math.sin(u * 10 + t * 0.9)), 4); // light on the folds
        const a = 0.05 + near * (0.12 + fold * 0.62);
        const path = new Path2D();
        for (let y = -30; y <= h + 30; y += 18) {
          const k = y / h;
          const x = x0
            + Math.sin(k * 2.1 + u * 4.2 + t * 0.7) * 70 * (0.5 + near)
            + Math.sin(k * 5.3 - t * 1.1 + u * 9) * 18
            + (mx - 0.5) * 140 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) * near;
          if (y === -30) path.moveTo(x, y); else path.lineTo(x, y);
        }
        if (a > 0.16) { ctx.lineWidth = 3.2; ctx.strokeStyle = `rgba(0,196,106,${a * 0.18})`; ctx.stroke(path); }
        ctx.lineWidth = 0.7;
        ctx.strokeStyle = fold > 0.6 && near > 0.5 ? `rgba(190,255,225,${a})` : `rgba(0,196,106,${a})`;
        ctx.stroke(path);
      }
      ctx.globalCompositeOperation = "source-over";
      if (!still && visible) raf = requestAnimationFrame(draw);
    };
    const move = (e: PointerEvent) => { tmx = e.clientX / window.innerWidth; };
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !still && visible) raf = requestAnimationFrame(draw); };
    // Only animate while on screen (the page has several of these).
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; vis(); });
    io.observe(c);
    fit(); draw();
    window.addEventListener("resize", fit); window.addEventListener("pointermove", move); document.addEventListener("visibilitychange", vis);
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.removeEventListener("resize", fit); window.removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", vis); };
  }, []);
  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />;
}

