"use client";
import { useEffect, useState } from "react";
import { useOnScreen } from "./use-on-screen";

/**
 * Knotfy's "liquid light": deep green with soft neon-green light drifting slowly, like light under water.
 * Only transforms and opacity are animated (smooth on phones), and it rests completely for people who
 * ask their phone to reduce motion. Put it inside a dark card with `relative overflow-hidden`.
 * Season adds a gentle touch on top: soft falling light at Christmas, sparkles at New Year.
 */
export type Season = "christmas" | "newyear" | null;

export function LiquidLight({ season = null, intensity = 1, fall = 260 }: { season?: Season; intensity?: number; fall?: number }) {
  const [s, setS] = useState<Season>(season);
  const [box, seen] = useOnScreen<HTMLDivElement>();
  // Admin preview: ?season=christmas / newyear / off on any page.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("season");
    if (q === "christmas" || q === "newyear") setS(q); else if (q === "off") setS(null); else setS(season);
  }, [season]);
  return (
    <div ref={box} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${seen ? "" : "kn-rest"}`} style={{ ["--fall" as string]: `${fall}px` }}>
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_10%_0%,#0f3a24_0%,#0b1a12_55%,#071009_100%)]" />
      <span className="kn-liquid kn-liquid-a" style={{ opacity: 0.85 * intensity }} />
      <span className="kn-liquid kn-liquid-b" style={{ opacity: 0.7 * intensity }} />
      <span className="kn-liquid kn-liquid-c" style={{ opacity: 0.75 * intensity }} />
      <span className="kn-liquid-sheen" />
      {/* Keep it deep: a dark veil so white text always reads clearly over the light. */}
      <div className="absolute inset-0 bg-[radial-gradient(70%_65%_at_28%_48%,rgba(6,20,12,.5),rgba(6,20,12,.05)_75%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,.035),transparent_40%,rgba(0,0,0,.22))]" />
      {s === "christmas" && <Flakes />}
      {s === "newyear" && <Sparkles />}
    </div>
  );
}

// Fixed positions (no randomness) so the server and the phone draw the same thing.
const FLAKES = [6, 14, 22, 31, 39, 47, 55, 63, 71, 79, 87, 94].map((left, i) => ({ left, size: 2 + (i % 3), dur: 9 + (i % 5) * 1.7, delay: -(i * 1.3), drift: i % 2 ? 14 : -12 }));
function Flakes() {
  return <>{FLAKES.map((f, i) => (
    <span key={i} className="kn-flake" style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, ["--drift" as string]: `${f.drift}px` }} />
  ))}</>;
}

const SPARKS = [[12, 22], [28, 68], [44, 30], [62, 74], [78, 26], [90, 58], [52, 52], [20, 84]].map(([x, y], i) => ({ x, y, size: 8 + (i % 3) * 4, dur: 2.6 + (i % 4) * 0.7, delay: -(i * 0.55), mint: i % 3 === 0 }));
function Sparkles() {
  return <>{SPARKS.map((p, i) => (
    <svg key={i} className="kn-spark" viewBox="0 0 24 24" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.size, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` }}>
      <path d="M12 0c.6 5.4 3 9.6 12 12-9 2.4-11.4 6.6-12 12-.6-5.4-3-9.6-12-12 9-2.4 11.4-6.6 12-12z" fill={p.mint ? "#9ff0c6" : "#ffffff"} />
    </svg>
  ))}</>;
}

/** "Merry Christmas" / "Happy New Year" label that follows the same season (and the admin ?season= preview). */
export function SeasonChip({ season }: { season: Season }) {
  const [s, setS] = useState<Season>(season);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("season");
    setS(q === "christmas" || q === "newyear" ? q : q === "off" ? null : season);
  }, [season]);
  if (!s) return null;
  return <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] font-medium text-white/85 shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)] backdrop-blur">{s === "christmas" ? "Merry Christmas" : "Happy New Year"}</span>;
}
