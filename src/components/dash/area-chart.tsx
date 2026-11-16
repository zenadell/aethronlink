"use client";
import { useMemo, useRef, useState } from "react";

type P = { date: string; revenue: number; handoffs: number };
const W = 800, H = 260, PAD = 8;

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
function smooth(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const t = 0.18;
    d += ` C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export function AreaChart({ data, symbol }: { data: P[]; symbol: string }) {
  const [mode, setMode] = useState<"revenue" | "handoffs">("revenue");
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const vals = data.map((d) => (mode === "revenue" ? d.revenue / 100 : d.handoffs));
  const max = Math.max(1, ...vals) * 1.15;
  const pts = useMemo(() => vals.map((v, i) => [PAD + (i / Math.max(1, vals.length - 1)) * (W - PAD * 2), H - 24 - (v / max) * (H - 48)] as [number, number]), [vals, max]);
  const line = smooth(pts);
  const area = `${line} L${pts[pts.length - 1][0]},${H} L${pts[0][0]},${H} Z`;
  const color = mode === "revenue" ? "#34d399" : "#8b7bff";
  const fmt = (v: number) => (mode === "revenue" ? symbol + new Intl.NumberFormat("en", { notation: v >= 100000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(v) : `${v} chats`);
  const label = (s: string) => new Date(s).toLocaleDateString("en", { day: "numeric", month: "short" });

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(vals.length - 1, Math.round(((x - PAD) / (W - PAD * 2)) * (vals.length - 1)))));
  };
  const hp = hover !== null ? pts[hover] : null;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex rounded-full border border-line bg-white/[.03] p-1 text-[12.5px]">
          {(["revenue", "handoffs"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3.5 py-1.5 font-medium transition ${mode === m ? "bg-white/10 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,.08)]" : "text-muted hover:text-ink-2"}`}>
              {m === "revenue" ? "Revenue" : "Chats"}
            </button>
          ))}
        </div>
        <p className="font-mono text-[11px] text-muted">{hover !== null ? label(data[hover].date) : "Last 30 days"}</p>
      </div>
      <div className="relative">
        <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="h-[220px] w-full touch-none sm:h-[260px]" preserveAspectRatio="none" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          <defs>
            <linearGradient id={`fill-${mode}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset=".6" stopColor={color} stopOpacity=".06" /><stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
            <filter id="lglow" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
          </defs>
          {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={W} y1={H * g} y2={H * g} stroke="rgba(255,255,255,.05)" strokeDasharray="3 6" vectorEffect="non-scaling-stroke" />)}
          <path d={area} fill={`url(#fill-${mode})`} />
          <path d={line} fill="none" stroke={color} strokeWidth="6" opacity=".35" filter="url(#lglow)" vectorEffect="non-scaling-stroke" />
          <path key={mode} d={line} fill="none" stroke={color} strokeWidth="2.25" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="draw" style={{ ["--len" as string]: 2400 }} />
          {hp && <line x1={hp[0]} x2={hp[0]} y1="0" y2={H} stroke="rgba(255,255,255,.18)" vectorEffect="non-scaling-stroke" />}
        </svg>
        {hp && hover !== null && (
          <>
            <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas" style={{ left: `${(hp[0] / W) * 100}%`, top: `${(hp[1] / H) * 100}%`, background: color, boxShadow: `0 0 0 4px ${color}33, 0 0 20px ${color}` }} />
            <div className="pointer-events-none absolute -translate-x-1/2 rounded-xl border border-white/10 bg-[#0d1412]/95 px-3 py-2 shadow-2xl backdrop-blur" style={{ left: `clamp(70px, ${(hp[0] / W) * 100}%, calc(100% - 70px))`, top: `max(0px, calc(${(hp[1] / H) * 100}% - 64px))` }}>
              <p className="font-mono text-[10.5px] text-muted">{label(data[hover].date)}</p>
              <p className="text-[14px] font-semibold tabular text-ink">{fmt(vals[hover])}</p>
              <p className="text-[11px] text-muted">{mode === "revenue" ? `${data[hover].handoffs} chats` : symbol + Math.round(data[hover].revenue / 100).toLocaleString("en")}</p>
            </div>
          </>
        )}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[10.5px] text-faint">
        <span>{label(data[0].date)}</span><span>{label(data[Math.floor(data.length / 2)].date)}</span><span>Today</span>
      </div>
    </div>
  );
}
