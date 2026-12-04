import type { PageDesign } from "@/lib/page-design";

/** Colour sets for the liquid light on a seller's page. */
export const LIQUID_COLORS = {
  emerald: { name: "Emerald", c: ["#1cf08f", "#5ee39a", "#0a9f5c"] },
  aurora: { name: "Aurora", c: ["#12d6b8", "#3b8cff", "#7cf0b4"] },
  violet: { name: "Violet", c: ["#9b6cff", "#ff7ad9", "#5b3bdb"] },
  sunset: { name: "Sunset", c: ["#ff8f45", "#ff5a8a", "#ffc24d"] },
  ocean: { name: "Ocean", c: ["#1f6bff", "#2fd4ff", "#0436a8"] },
  gold: { name: "Gold", c: ["#ffd36b", "#f0a830", "#fff1c2"] },
  rose: { name: "Rose", c: ["#ff7a95", "#ffb3c6", "#d63b62"] },
} as const;
export type LiquidColor = keyof typeof LIQUID_COLORS;

/**
 * The seller's own liquid light behind their whole page: soft colour drifting like light under water.
 * Only transforms animate (smooth on phones) and it rests for people who ask for reduced motion.
 */
export function PageLiquid({ d }: { d: PageDesign }) {
  const c = LIQUID_COLORS[d.liquidColor as LiquidColor] ?? LIQUID_COLORS.emerald;
  const dark = d.mode === "dark";
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ ["--pl-1" as string]: c.c[0], ["--pl-2" as string]: c.c[1], ["--pl-3" as string]: c.c[2], ["--pl-speed" as string]: String(d.liquidSpeed), ["--pl-blur" as string]: `${d.liquidSoft}px`, ["--pl-o" as string]: String(dark ? Math.min(1, d.liquidStrength * 1.15) : d.liquidStrength * 0.8), mixBlendMode: dark ? "screen" : "normal" }}>
      <div className={`absolute inset-0 ${d.liquidFlow === "swirl" ? "kn-pl-swirl" : ""} ${d.liquidFlow === "rise" ? "kn-pl-rise" : ""}`}>
        <span className="kn-pl kn-pl-a" />
        <span className="kn-pl kn-pl-b" />
        <span className="kn-pl kn-pl-c" />
      </div>
    </div>
  );
}
