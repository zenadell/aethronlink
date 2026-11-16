// Generic glyphs (not platform logos) + a colour per channel, used across the product.
const G: Record<string, { d: string; color: string }> = {
  ig: { d: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM17.3 6.7h.01", color: "#ff6b9a" },
  status: { d: "M12 3a9 9 0 1 1-9 9M3 12a9 9 0 0 1 3-6.7M8 3.9A9 9 0 0 1 12 3M12 8v4l2.5 2", color: "#34d399" },
  tt: { d: "M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.4 2.6 2.2 4.4 5 4.7", color: "#5cc8ff" },
  fb: { d: "M14 8h2.5V4.5H14A3.5 3.5 0 0 0 10.5 8v2.5H8V14h2.5v6.5H14V14h2.5l.5-3.5h-3V8z", color: "#6f9bff" },
  x: { d: "M4 4l16 16M20 4L4 20", color: "#eef4f1" },
  qr: { d: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2", color: "#d4f25a" },
  web: { d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3z", color: "#8b7bff" },
  ads: { d: "M4 10v4l3 .5L9 20h2l-1-5.2L20 18V6L7 9.5 4 10z", color: "#f6b553" },
  page: { d: "M12 3l7.5 3v5.5c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V6zM8.5 12l2.5 2.5 4.5-5", color: "#a7f3d0" },
  "": { d: "M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1", color: "#b9c5bf" },
};

export const channelColor = (key: string | null | undefined) => (G[key ?? ""] ?? G[""]).color;

export function ChannelIcon({ k, size = 34, className = "" }: { k: string | null | undefined; size?: number; className?: string }) {
  const g = G[k ?? ""] ?? { d: "M5 12h14M12 5v14", color: "#b9c5bf" };
  return (
    <span className={`grid shrink-0 place-items-center rounded-[10px] ${className}`}
      style={{ width: size, height: size, background: `${g.color}1a`, boxShadow: `inset 0 0 0 1px ${g.color}33, 0 0 24px -6px ${g.color}66` }}>
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke={g.color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={g.d} /></svg>
    </span>
  );
}
