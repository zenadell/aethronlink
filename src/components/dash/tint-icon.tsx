// Apple Health–style tinted glyph: colour-filled circle with a white symbol.
const PATHS: Record<string, string> = {
  money: "M12 3v18M16.5 7.5c-1-1.3-2.6-2-4.5-2-2.5 0-4.5 1.3-4.5 3.2 0 4.6 9 2.4 9 7 0 1.9-2 3.3-4.5 3.3-2 0-3.7-.8-4.6-2.2",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z",
  chat: "M4 5h16v11H9l-5 4z",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  phone: "M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2",
  bolt: "M13 2 4.5 13.5H12L11 22l8.5-11.5H12z",
  spark: "M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z",
  users: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  shield: "M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z",
  pen: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
};
const TINTS: Record<string, [string, string]> = {
  green: ["#2fd486", "#0a9f5c"], violet: ["#9c87ff", "#6a4dff"], blue: ["#4ab3ff", "#0a7aff"],
  orange: ["#ffb340", "#ff8a00"], pink: ["#ff7aa2", "#ff2d6f"], teal: ["#4fd8d0", "#0bb3a8"],
};

export function TintIcon({ name, tint = "green", size = 30 }: { name: keyof typeof PATHS | string; tint?: keyof typeof TINTS | string; size?: number }) {
  const [a, b] = TINTS[tint] ?? TINTS.green;
  return (
    <span className="grid shrink-0 place-items-center rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,.35),0_4px_10px_-4px_rgba(0,0,0,.25)]" style={{ width: size, height: size, background: `linear-gradient(180deg, ${a}, ${b})` }}>
      <svg width={size * 0.52} height={size * 0.52} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[name] ?? PATHS.bolt} /></svg>
    </span>
  );
}

/** Card heading: tinted icon + coloured label, like Apple Health's category headers. */
export function CardKicker({ icon, tint, children, color }: { icon: string; tint: string; color: string; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.01em]" style={{ color }}>
      <TintIcon name={icon} tint={tint} size={24} />{children}
    </p>
  );
}
