/** Radial gauge, 0–100. */
export function Ring({ value, size = 132, label, sub }: { value: number; size?: number; label: string; sub?: string }) {
  const r = 52, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
        <defs><linearGradient id="ring-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d4f25a" /><stop offset="1" stopColor="#34d399" /></linearGradient></defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="9" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="url(#ring-g)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} style={{ filter: "drop-shadow(0 0 8px rgba(52,211,153,.6))", transition: "stroke-dasharray 1.2s cubic-bezier(.16,1,.3,1)" }} />
      </svg>
      <div className="relative text-center">
        <p className="font-display text-[28px] font-semibold leading-none tabular text-ink">{label}</p>
        {sub && <p className="mt-1 text-[11px] text-muted">{sub}</p>}
      </div>
    </div>
  );
}

/** Tiny line chart. */
export function Sparkline({ values, color = "#34d399", className = "" }: { values: number[]; color?: string; className?: string }) {
  const max = Math.max(1, ...values), n = values.length;
  const pts = values.map((v, i) => `${(i / Math.max(1, n - 1)) * 100},${30 - (v / max) * 26 - 2}`).join(" ");
  const id = `sp-${color.replace("#", "")}`;
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={`h-10 w-full ${className}`} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".3" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <polygon points={`0,30 ${pts} 100,30`} fill={`url(#${id})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export function Delta({ now, prev, invert = false }: { now: number; prev: number; invert?: boolean }) {
  if (!prev) return now ? <span className="rounded-full bg-white/[.06] px-1.5 py-0.5 font-mono text-[10.5px] text-muted">new</span> : null;
  const d = Math.round(((now - prev) / prev) * 100);
  const good = invert ? d <= 0 : d >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10.5px] ${good ? "bg-brand-soft text-brand" : "bg-danger-soft text-danger"}`}>
      {d >= 0 ? "▲" : "▼"} {Math.abs(d)}%
    </span>
  );
}
