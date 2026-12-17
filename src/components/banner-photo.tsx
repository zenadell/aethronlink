/**
 * A seller's banner photo melting into the page, so photo and page read as one piece (like TikTok).
 * Three copies of the same photo, top to bottom: the sharp one, a soft blur of itself, and that blur shifted towards
 * the page (lifted on a light page, dimmed on a dark one). Each gives way to the next: detail goes first, then the
 * colour walks to the page's own. So there is no edge, no grey mud and nothing busy behind the name.
 * Fills its parent; the photo itself is cropped to the top PHOTO of it and only its colours run further down.
 * Used by the seller page and by the preview in Profile → Banner.
 */

/** A mask that stays full until `from` % and eases (no visible start or end) to nothing at `to` %. */
function melt(from: number, to: number): React.CSSProperties {
  const n = 12;
  const stops = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = 1 - t * t * t * (t * (t * 6 - 15) + 10);
    return `rgba(0,0,0,${a.toFixed(3)}) ${(from + (to - from) * t).toFixed(1)}%`;
  });
  const m = `linear-gradient(180deg, #000 0%, ${stops.join(", ")})`;
  return { maskImage: m, WebkitMaskImage: m };
}
const PHOTO = 74; // % of the height the photo covers
const SHARP = melt(32, 70), SOFT = melt(36, 80), TAIL = melt(46, 100);

/** The three copies, bottom to top: each one's mask, and how its picture is cropped and toned. */
export function bannerLayers(x: number, y: number, dark: boolean): [React.CSSProperties, React.CSSProperties][] {
  const box: React.CSSProperties = { height: `${PHOTO}%`, objectPosition: `${x}% ${y}%` };
  // Nobody can see detail in a blur, so it is simply stretched to reach the bottom.
  const blur = (px: number, tone: string): React.CSSProperties => ({ ...box, filter: `blur(${px}px) ${tone}`, transform: `scale(1.12, ${(108 / PHOTO).toFixed(2)})`, transformOrigin: "50% 0" });
  return [
    // Low contrast first, so shadows lift (or lights dim) towards the page without any colour clipping to a hard edge.
    [TAIL, blur(44, dark ? "contrast(.6) brightness(.36) saturate(1.9)" : "contrast(.42) brightness(1.5) saturate(2.6)")],
    [SOFT, blur(22, dark ? "brightness(.66) saturate(1.25)" : "contrast(.85) brightness(1.08) saturate(1.3)")],
    [SHARP, box],
  ];
}

/** `over` (the banner video) puts a moving copy on top of each still one. */
export function BannerPhoto({ src, x, y, light, dark, eager = false, over }: { src: string; x: number; y: number; light: boolean; dark: boolean; eager?: boolean; over?: React.ReactNode[] }) {
  const layers = bannerLayers(x, y, dark);
  return (
    <>
      {layers.map(([mask, img], i) => (
        <div key={i} className="absolute inset-0 overflow-hidden" style={mask}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" draggable={false} fetchPriority={eager && i === 2 ? "high" : undefined} className="w-full max-w-none object-cover" style={img} />
          {over?.[i]}
        </div>
      ))}
      {light && <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/30 to-transparent" />}
    </>
  );
}

const FILL = melt(4, 74), GLOW = melt(30, 100);

/**
 * The colour version, melting the same way and over the same height as the photo. A deep colour fading straight into a
 * light page goes grey, so it passes through a brighter shade of itself (`glow`) first. Gradients only, no blur: light on phones.
 */
export function BannerColor({ fill, glow, dark }: { fill: string; glow: string; dark: boolean }) {
  return (
    <>
      <div className="absolute inset-0" style={{ ...GLOW, background: glow, opacity: dark ? 0.5 : 0.72 }} />
      <div className="absolute inset-0" style={{ ...FILL, background: fill }} />
    </>
  );
}
