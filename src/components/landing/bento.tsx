"use client";
import { useEffect, useState } from "react";
import { useTicker } from "../motion";
import { ChannelIcon, channelColor } from "../channel-icon";

/* 1 ─ A buyer's message gets typed, the ref lights up, and the sale is credited. */
export function RefDemo() {
  const full = "Hi! I want the brown tote, size M";
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState(0); // 0 typing, 1 ref, 2 credited
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(full.length); setPhase(2); return; }
    let t: ReturnType<typeof setTimeout>;
    const run = (i: number) => {
      if (i <= full.length) { setN(i); setPhase(0); t = setTimeout(() => run(i + 1), 45); }
      else { setPhase(1); t = setTimeout(() => { setPhase(2); t = setTimeout(() => run(0), 2600); }, 900); }
    };
    run(0);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="space-y-3">
      <div className="ml-auto w-[88%] rounded-[20px] rounded-br-[6px] bg-[#dcf5e7] px-4 py-3">
        <p className={`text-[14px] text-ink ${phase === 0 ? "caret" : ""}`}>{full.slice(0, n)}</p>
        <p className={`mt-2 inline-flex rounded-md px-1.5 py-0.5 font-mono text-[11.5px] transition-all duration-500 ${phase >= 1 ? "bg-white text-brand-ink shadow-[0_2px_8px_-2px_rgba(10,159,92,.35)]" : "text-faint"}`}>(ref IG-K7Q2)</p>
      </div>
      <div className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-all duration-700 ${phase === 2 ? "border-transparent bg-white shadow-[0_10px_30px_-12px_rgba(0,0,0,.18)]" : "border-transparent bg-white/50 opacity-50"}`}>
        <ChannelIcon k="ig" size={30} />
        <div className="flex-1"><p className="text-[13px] font-medium text-ink">Instagram bio</p><p className="text-[12px] text-muted">IG-K7Q2 → sale</p></div>
        <p className="text-lg font-semibold tracking-[-0.02em] text-brand tabular">+₦25,000</p>
      </div>
    </div>
  );
}

/* 2 ─ Plain link strands the buyer; ours opens the app. */
export function AppOpenDemo() {
  const t = useTicker(2, 2400);
  return (
    <div className="grid grid-cols-2 gap-3">
      {[
        { label: "Plain wa.me", ok: false },
        { label: "AethronLink", ok: true },
      ].map((c) => (
        <div key={c.label} className={`relative overflow-hidden rounded-2xl border p-3 ${c.ok ? "border-transparent bg-white shadow-[0_10px_30px_-14px_rgba(10,159,92,.4)]" : "border-transparent bg-white/70"}`}>
          <p className="text-[12px] font-medium text-muted">{c.label}</p>
          <div className="relative mt-3 h-24 overflow-hidden rounded-xl border border-black/[.06] bg-[#f6f6f8]">
            <div className="flex items-center gap-1 border-b border-black/[.05] bg-white px-2 py-1"><span className="h-1 w-6 rounded bg-black/10" /><span className="ml-auto h-1 w-3 rounded bg-black/10" /></div>
            <div className={`absolute inset-x-0 bottom-0 top-5 grid place-items-center transition-all duration-700 ${t === 1 ? "opacity-100" : "opacity-0"}`}>
              {c.ok ? (
                <div className="w-[80%] space-y-1.5"><div className="h-2 w-[70%] rounded bg-white shadow-sm" /><div className="ml-auto h-2 w-[55%] rounded bg-brand/40" /><div className="h-2 w-[40%] rounded bg-white shadow-sm" /></div>
              ) : (
                <div className="text-center"><div className="mx-auto grid h-8 w-8 place-items-center rounded border border-black/15"><div className="h-4 w-4 bg-[repeating-linear-gradient(90deg,#0003_0_2px,transparent_2px_4px)]" /></div><p className="mt-1 text-[9px] text-muted">Log in to web</p></div>
              )}
            </div>
            <div className={`absolute inset-x-0 bottom-0 top-5 grid place-items-center transition-opacity duration-500 ${t === 0 ? "opacity-100" : "opacity-0"}`}><div className="h-3 w-3 animate-spin rounded-full border-2 border-black/10 border-t-black/50" /></div>
          </div>
          <p className={`mt-2.5 text-[12.5px] font-medium ${c.ok ? "text-brand" : "text-danger"}`}>{c.ok ? "Opens WhatsApp ✓" : "Buyer gives up ✕"}</p>
        </div>
      ))}
    </div>
  );
}

/* 3 ─ The ban switch flips and every link reroutes. */
export function BanSwitchDemo() {
  const on = useTicker(2, 2800) === 1;
  return (
    <div className="space-y-3">
      <div className={`flex items-center justify-between rounded-2xl border p-3.5 transition-colors duration-500 ${on ? "border-transparent bg-white shadow-[0_10px_30px_-14px_rgba(199,106,0,.45)]" : "border-transparent bg-white"}`}>
        <div><p className="text-[13.5px] font-medium text-ink">Ban switch</p><p className="font-mono text-[11px] text-muted">{on ? "→ backup +234 902 •••" : "main +234 803 •••"}</p></div>
        <div className={`relative h-7 w-12 rounded-full transition-colors duration-500 ${on ? "bg-[#ff9f0a]" : "bg-[#34c759]"}`}>
          <div className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all duration-500 ${on ? "left-6" : "left-1"}`} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {["Bio link", "Status", "Flyer QR"].map((l, i) => (
          <div key={l} className="rounded-xl bg-white px-2.5 py-2 text-center shadow-sm" style={{ transitionDelay: `${i * 120}ms` }}>
            <p className="text-[11px] text-muted">{l}</p>
            <p className={`mt-0.5 text-[11.5px] font-medium transition-colors duration-500 ${on ? "text-warn" : "text-brand"}`} style={{ transitionDelay: `${i * 120}ms` }}>{on ? "backup ✓" : "main ✓"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* 4 ─ Weekly report bars grow. */
export function ReportDemo() {
  const data = [["ig", "Instagram", 186, 100], ["status", "Status", 94, 51], ["tt", "TikTok", 22, 12]] as const;
  return (
    <div className="space-y-3.5">
      {data.map(([k, n, v, w], i) => (
        <div key={k}>
          <div className="flex items-baseline justify-between text-[13px]"><span className="text-ink-2">{n}</span><span className="font-semibold tabular text-ink">₦{v}k</span></div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-black/[.06]">
            <div className="grow-x h-full rounded-full" style={{ width: `${w}%`, animationDelay: `${i * 150}ms`, background: channelColor(k) }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* 5 ─ Trust page facts. */
export function TrustDemo() {
  return (
    <div className="rounded-[20px] bg-white p-4 shadow-[0_10px_30px_-14px_rgba(0,0,0,.18)]">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] font-semibold text-white">A</div>
        <div><p className="text-[14px] font-medium text-ink">Amaka Bags</p><p className="text-[11.5px] text-muted">Lekki, Lagos</p></div>
      </div>
      <ul className="mt-3 space-y-1.5 text-[12.5px] text-ink-2">
        {["Same number for 7 months", "97 sales logged in 90 days", "Refund within 3 days"].map((f) => (
          <li key={f} className="flex items-center gap-2"><span className="grid h-4 w-4 place-items-center rounded-full bg-brand text-[9px] text-white">✓</span>{f}</li>
        ))}
      </ul>
    </div>
  );
}
