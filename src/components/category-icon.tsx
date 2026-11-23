/**
 * Knotfy category icons: hand-drawn line icons (24px grid) in one ink colour on a neutral tile, the
 * same restrained style for every category. Selected = white on Knotfy green. One quiet motion:
 * a small lift on hover (see .cat-ico in globals.css). Replaces the emoji icons.
 */
import type { CSSProperties, ReactNode } from "react";

type Def = { draw: ReactNode };

const P = (d: string) => <path d={d} />;

const ICONS: Record<string, Def> = {
  fashion: { draw: <>{P("M5 9.5h14l-1.2 9.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 9.5Z")}{P("M9 9.5V7.8a3 3 0 0 1 6 0v1.7")}{P("M10.6 13.2h2.8v1.9h-2.8z")}</> },
  beauty: { draw: <>{P("M9 13h6v6.5a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 19.5V13Z")}{P("M10 13V8.6L14 5v8")}{P("M8 13h8")}</> },
  hair: { draw: <>{P("M4.5 13.5h15v2.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5v-2.5Z")}{P("M6.5 13.5V11M9 13.5V10M11.5 13.5V11M14 13.5V10M16.5 13.5V11")}{P("M5 5.8c2-1.6 4.5-1.6 6.5 0s4.5 1.6 6.5 0")}</> },
  food: { draw: <>{P("M4 15.5 19.5 9v8.5a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 17.5v-2Z")}{P("M4 15.5h15.5")}{P("M16.5 7.8c0-1.3.9-2.3 2-2.3")}</> },
  gadgets: { draw: <>{P("M7.5 3.5h9a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1.5-1.5Z")}{P("M10.5 6h3")}{P("M11 17.5h2")}</> },
  home: { draw: <>{P("M5 11.5V9.8A2.3 2.3 0 0 1 7.3 7.5h9.4A2.3 2.3 0 0 1 19 9.8v1.7")}{P("M3.5 13a1.5 1.5 0 0 1 3 0v1.5h11V13a1.5 1.5 0 0 1 3 0v4a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17v-4Z")}{P("M6 18.5v1.5M18 18.5v1.5")}</> },
  property: { draw: <>{P("M4.5 10.5 12 4.5l7.5 6V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19v-8.5Z")}{P("M10 20.5v-4.8a2 2 0 0 1 4 0v4.8")}</> },
  shortlets: { draw: <>{P("M3.5 18.5v-9M20.5 18.5v-5H3.5")}{P("M6.5 13.5v-1.8a1.7 1.7 0 0 1 1.7-1.7h2.6a1.7 1.7 0 0 1 1.7 1.7v1.8")}{P("M3.5 16.5h17")}</> },
  services: { draw: <>{P("M14.6 4.2a4 4 0 0 0-4.9 5.3L4.6 14.6a2 2 0 1 0 2.8 2.8l5.1-5.1a4 4 0 0 0 5.3-4.9l-2.3 2.3-2.3-.5-.5-2.3 2.3-2.3Z")}{P("M15 15l4 4")}</> },
  events: { draw: <>{P("M4 20 8.2 8.3l7.5 7.5L4 20Z")}{P("M14 4.5c.7 1 .6 2.3-.2 3.1M19.5 10c-1-.7-2.3-.6-3.1.2M17.5 4.5v.01M20 7v.01M12 3.5v.01")}</> },
  health: { draw: <>{P("M6.5 8v8M17.5 8v8M4 10v4M20 10v4")}{P("M6.5 12h11")}</> },
  kids: { draw: <>{P("M12 20.5a5.5 5.5 0 0 1-5.5-5.5c0-2.7 2.5-5 5.5-5s5.5 2.3 5.5 5a5.5 5.5 0 0 1-5.5 5.5Z")}{P("M7.8 8.6a2 2 0 1 1 2.6-2.3M16.2 8.6a2 2 0 1 0-2.6-2.3")}{P("M10.4 14v.01M13.6 14v.01M11 16.6c.6.5 1.4.5 2 0")}</> },
  other: { draw: <>{P("M11 4l1.6 4.4L17 10l-4.4 1.6L11 16l-1.6-4.4L5 10l4.4-1.6L11 4Z")}{P("M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8L18 15Z")}</> },
};

/** The bare icon (inherits size from `size`). */
export function CategoryGlyph({ category, size = 24, className = "" }: { category: string; size?: number; className?: string }) {
  const d = ICONS[category] ?? ICONS.other;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {d.draw}
    </svg>
  );
}

/** Icon on its neutral tile. `on` = selected (white glyph, for the dark selected card). */
export function CategoryIcon({ category, size = 44, on = false, className = "" }: { category: string; size?: number; on?: boolean; className?: string }) {
  const style = { width: size, height: size } as CSSProperties;
  return (
    <span className={`cat-ico ${on ? "is-on" : ""} ${className}`} style={style}>
      <CategoryGlyph category={category} size={Math.round(size * 0.5)} />
    </span>
  );
}
