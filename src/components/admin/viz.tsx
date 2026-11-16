import { ChannelIcon } from "../channel-icon";

export const naira = (kobo: number, compact = false) => {
  const v = kobo / 100;
  if (compact && Math.abs(v) >= 1000) return "₦" + new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(v);
  return "₦" + Math.round(v).toLocaleString("en");
};

export function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev && !now) return <span className="text-[12px] text-faint">–</span>;
  if (!prev) return <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[11.5px] font-semibold text-brand-ink">new</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  const up = pct >= 0;
  return <span className={`rounded-full px-1.5 py-0.5 text-[11.5px] font-semibold tabular ${up ? "bg-brand-soft text-brand-ink" : "bg-danger-soft text-danger"}`}>{up ? "▲" : "▼"} {Math.abs(pct)}%</span>;
}

export function Kpi({ label, value, sub, delta, tone = "#1d1d1f" }: { label: string; value: string; sub?: React.ReactNode; delta?: React.ReactNode; tone?: string }) {
  return (
    <div className="glass-card rounded-[22px] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2"><p className="text-[12.5px] font-medium text-muted">{label}</p>{delta}</div>
      <p className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.035em] tabular" style={{ color: tone }}>{value}</p>
      {sub && <p className="mt-2 text-[12px] text-muted">{sub}</p>}
    </div>
  );
}

/** Smooth area + bars, pure SVG (server rendered). */
export function TrendChart({ data, field, color, format = (n: number) => String(n), height = 180 }: { data: { date: string; [k: string]: number | string }[]; field: string; color: string; format?: (n: number) => string; height?: number }) {
  const w = 720, h = height, pad = 6;
  const vals = data.map((d) => Number(d[field]) || 0);
  const max = Math.max(1, ...vals);
  const x = (i: number) => pad + (i / Math.max(1, data.length - 1)) * (w - pad * 2);
  const y = (v: number) => h - 20 - (v / max) * (h - 34);
  let d = `M${x(0)},${y(vals[0] ?? 0)}`;
  for (let i = 0; i < vals.length - 1; i++) { const mx = (x(i) + x(i + 1)) / 2; d += ` C${mx},${y(vals[i])} ${mx},${y(vals[i + 1])} ${x(i + 1)},${y(vals[i + 1])}`; }
  const id = `g-${field}`;
  const total = vals.reduce((a, b) => a + b, 0);
  const peak = vals.indexOf(max);
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`${field} per day, total ${format(total)}`}>
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".22" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={w} y1={(h - 20) * f + 6} y2={(h - 20) * f + 6} stroke="rgba(0,0,0,.05)" />)}
        {vals.map((v, i) => <rect key={i} x={x(i) - 4} width="8" y={y(v)} height={Math.max(0, h - 20 - y(v))} rx="3" fill={color} opacity=".14" />)}
        <path d={`${d} L${x(vals.length - 1)},${h - 20} L${x(0)},${h - 20} Z`} fill={`url(#${id})`} />
        <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        {max > 0 && <><circle cx={x(peak)} cy={y(max)} r="4.5" fill="#fff" stroke={color} strokeWidth="2.5" /><text x={Math.min(w - 40, Math.max(40, x(peak)))} y={Math.max(14, y(max) - 10)} textAnchor="middle" fontSize="12" fontWeight="600" fill="#1d1d1f">{format(max)}</text></>}
        <text x="0" y={h - 4} fontSize="11" fill="#a1a1a6">{data[0]?.date.slice(5)}</text>
        <text x={w} y={h - 4} fontSize="11" fill="#a1a1a6" textAnchor="end">Today</text>
      </svg>
    </figure>
  );
}

const SRC: Record<string, { label: string; icon: string; color: string }> = {
  instagram: { label: "Instagram", icon: "ig", color: "#e1306c" }, tiktok: { label: "TikTok", icon: "tt", color: "#00a3c4" },
  whatsapp: { label: "WhatsApp", icon: "status", color: "#0a9f5c" }, facebook: { label: "Facebook", icon: "fb", color: "#1877f2" },
  x: { label: "X (Twitter)", icon: "x", color: "#1d1d1f" }, google: { label: "Google search", icon: "web", color: "#7b61ff" },
  aethronlink: { label: "AethronLink pages", icon: "page", color: "#067a46" }, direct: { label: "Direct / typed in", icon: "", color: "#8e8e93" },
  other: { label: "Other sites", icon: "web", color: "#c48a00" }, unknown: { label: "Unknown (before tracking)", icon: "", color: "#c7c7cc" },
};
export const sourceLabel = (k: string | null) => SRC[k ?? "unknown"]?.label ?? k ?? "Unknown";

export function SourceBars({ sources }: { sources: { k: string; n: number }[] }) {
  const total = sources.reduce((a, s) => a + s.n, 0) || 1;
  if (!sources.length) return <p className="py-6 text-center text-[13px] text-muted">No signups in this period.</p>;
  return (
    <ul className="space-y-3">
      {sources.map((s) => {
        const m = SRC[s.k] ?? SRC.other;
        const pct = Math.round((s.n / total) * 100);
        return (
          <li key={s.k} className="grid grid-cols-[30px_1fr_auto] items-center gap-3">
            {m.icon ? <ChannelIcon k={m.icon} size={30} /> : <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-black/[.06] text-[12px] text-muted">↗</span>}
            <div>
              <div className="flex justify-between text-[13px]"><span className="font-medium text-ink">{m.label}</span><span className="tabular text-muted">{pct}%</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/[.05]"><div className="grow-x h-full rounded-full" style={{ width: `${Math.max(3, pct)}%`, background: m.color }} /></div>
            </div>
            <span className="w-10 text-right text-[14px] font-semibold tabular">{s.n}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function Funnel({ steps }: { steps: { label: string; n: number }[] }) {
  const top = Math.max(1, steps[0]?.n ?? 1);
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => {
        const pct = Math.round((s.n / top) * 100);
        const drop = i > 0 ? pct : null;
        return (
          <li key={s.label}>
            <div className="mb-1 flex items-baseline justify-between text-[13px]"><span className="font-medium text-ink">{s.label}</span><span className="tabular text-muted">{s.n}{drop !== null && <span className="ml-2 text-[11.5px]">({drop}% of signups)</span>}</span></div>
            <div className="h-7 overflow-hidden rounded-lg bg-black/[.04]"><div className="grow-x h-full rounded-lg" style={{ width: `${Math.max(2, pct)}%`, background: `linear-gradient(90deg, #16c07a, ${["#0a9f5c", "#0bb3a8", "#0a84ff", "#7b61ff", "#6a4dff"][i] ?? "#0a9f5c"})` }} /></div>
          </li>
        );
      })}
    </ol>
  );
}

/* Stylised outline of Nigeria (lon, lat), simplified for a dashboard, not survey-accurate. */
const NG: [number, number][] = [[2.69, 6.37], [2.72, 7.8], [2.72, 9.05], [3.1, 9.45], [3.6, 10.3], [3.62, 11.7], [4.1, 13.5], [5.0, 13.8], [6.4, 13.6], [7.1, 13.0], [8.0, 13.3], [9.0, 12.85], [10.0, 13.3], [11.0, 13.4], [12.3, 13.1], [13.3, 13.65], [14.1, 13.1], [14.6, 12.2], [14.2, 11.2], [13.4, 10.1], [13.2, 9.0], [12.5, 8.4], [12.0, 7.3], [11.1, 6.5], [10.5, 7.0], [9.8, 6.8], [9.2, 6.2], [8.8, 5.4], [8.5, 4.7], [7.5, 4.4], [6.7, 4.3], [6.0, 4.3], [5.3, 5.2], [4.9, 6.0], [4.3, 6.3], [3.4, 6.4]];
const BOX = { lon: [2.4, 15.0], lat: [4.0, 14.1] };

export function NigeriaMap({ cities }: { cities: { name: string; n: number; lat: number | null; lon: number | null; country: string | null }[] }) {
  const W = 560, H = 460;
  const px = (lon: number) => ((lon - BOX.lon[0]) / (BOX.lon[1] - BOX.lon[0])) * W;
  const py = (lat: number) => H - ((lat - BOX.lat[0]) / (BOX.lat[1] - BOX.lat[0])) * H;
  const inside = cities.filter((c) => c.lat !== null && c.lon !== null && c.country === "NG");
  const outside = cities.filter((c) => c.country && c.country !== "NG");
  const max = Math.max(1, ...inside.map((c) => c.n));
  const path = NG.map(([lo, la], i) => `${i ? "L" : "M"}${px(lo).toFixed(1)},${py(la).toFixed(1)}`).join(" ") + " Z";
  const top = new Set(inside.slice(0, 6).map((c) => c.name));
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Signups by city in Nigeria">
        <defs>
          <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.2" fill="rgba(10,159,92,.22)" /></pattern>
          <radialGradient id="pulse"><stop offset="0" stopColor="#0a9f5c" stopOpacity=".45" /><stop offset="1" stopColor="#0a9f5c" stopOpacity="0" /></radialGradient>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#0a9f5c" floodOpacity=".12" /></filter>
        </defs>
        <path d={path} fill="#ffffff" stroke="rgba(10,159,92,.35)" strokeWidth="1.5" strokeLinejoin="round" filter="url(#soft)" />
        <path d={path} fill="url(#dots)" />
        {inside.map((c) => {
          const r = 6 + (c.n / max) * 22;
          return (
            <g key={c.name}>
              <circle cx={px(c.lon!)} cy={py(c.lat!)} r={r * 1.9} fill="url(#pulse)" />
              <circle cx={px(c.lon!)} cy={py(c.lat!)} r={r * 0.55} fill="#0a9f5c" stroke="#fff" strokeWidth="2" />
              {top.has(c.name) && <text x={px(c.lon!) + r * 0.55 + 6} y={py(c.lat!) + 4} fontSize="13" fontWeight="600" fill="#1d1d1f" paintOrder="stroke" stroke="#fff" strokeWidth="4">{c.name} · {c.n}</text>}
            </g>
          );
        })}
      </svg>
      {outside.length > 0 && <p className="mt-2 text-[12.5px] text-muted">Outside Nigeria: {outside.slice(0, 6).map((c) => `${c.name} (${c.n})`).join(", ")}</p>}
      <p className="mt-1 text-[11px] text-faint">Approximate location from the signup&apos;s internet connection (city level). Never live tracking.</p>
    </div>
  );
}
