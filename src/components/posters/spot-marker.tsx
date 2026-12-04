"use client";
import { useEffect, useRef, useState } from "react";

/** A marked spot on a poster: ymin, xmin, ymax, xmax on a 0–1000 grid (the engine's format). */
export type Spot = [number, number, number, number];

/**
 * The poster image. While `marking` is on, the seller drags a box (finger or mouse) over the part
 * they want changed; everything outside it is dimmed so it's clear what will stay as it is.
 */
export function SpotMarker({ src, alt, busy, marking, spot, onSpot, highlight, className = "" }: { src: string; alt: string; busy?: boolean; marking: boolean; spot: Spot | null; onSpot: (s: Spot | null) => void; highlight?: Spot[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const from = useRef<[number, number] | null>(null);
  const [live, setLive] = useState<Spot | null>(null);
  // Marking just switched on: bring the poster into view (on a phone it's above the buttons).
  useEffect(() => {
    if (!marking || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (r.top < 60 || r.bottom > window.innerHeight) ref.current.scrollIntoView({ behavior: "smooth", block: r.height > window.innerHeight ? "start" : "center" });
  }, [marking]);
  const at = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    const c = (v: number) => Math.max(0, Math.min(1000, Math.round(v * 1000)));
    return [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)];
  };
  const box = (a: [number, number], b: [number, number]): Spot => [Math.min(a[1], b[1]), Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[0], b[0])];
  const shown = live ?? spot;

  return (
    <div ref={ref} className={`relative select-none ${marking ? "cursor-crosshair touch-none" : ""} ${className}`}
      onPointerDown={(e) => { if (!marking || busy) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = at(e); setLive(box(from.current, from.current)); }}
      onPointerMove={(e) => { if (from.current) setLive(box(from.current, at(e))); }}
      onPointerUp={(e) => {
        if (!from.current) return;
        const b = box(from.current, at(e)); from.current = null; setLive(null);
        onSpot(b[2] - b[0] >= 20 && b[3] - b[1] >= 20 ? b : null); // a tap, not a drag: clear it
      }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} draggable={false} className={`w-full rounded-[18px] bg-black/5 ${busy ? "opacity-60" : ""}`} />
      {marking && (
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden rounded-[18px]">
          {shown ? (
            <>
              <path fillRule="evenodd" fill="rgba(0,0,0,.45)" d={`M0 0H1000V1000H0Z M${shown[1]} ${shown[0]}V${shown[2]}H${shown[3]}V${shown[0]}Z`} />
              <rect x={shown[1]} y={shown[0]} width={shown[3] - shown[1]} height={shown[2] - shown[0]} fill="none" stroke="#00c46a" strokeWidth={3} vectorEffect="non-scaling-stroke" rx={6} />
            </>
          ) : <rect width="1000" height="1000" fill="rgba(0,0,0,.25)" />}
        </svg>
      )}
      {!marking && !!highlight?.length && (
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
          {highlight.map((h, i) => <rect key={i} x={h[1] - 8} y={h[0] - 8} width={h[3] - h[1] + 16} height={h[2] - h[0] + 16} fill="none" stroke="#ffb020" strokeWidth={3} strokeDasharray="8 6" vectorEffect="non-scaling-stroke" rx={8} />)}
        </svg>
      )}
      {marking && !shown && (
        <p className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 rounded-2xl bg-black/70 px-3 py-2.5 text-center text-[13.5px] font-medium text-white">Drag your finger over the part you want changed</p>
      )}
    </div>
  );
}
