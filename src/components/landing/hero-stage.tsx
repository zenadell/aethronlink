"use client";
import { useEffect, useState } from "react";
import { ChannelIcon, channelColor } from "../channel-icon";
import { Mark } from "../ui";

const SOURCES = [
  { k: "ig", name: "Instagram bio", y: 70, base: 412 },
  { k: "status", name: "WhatsApp Status", y: 170, base: 286 },
  { k: "tt", name: "TikTok video", y: 270, base: 538 },
  { k: "qr", name: "Flyer QR code", y: 370, base: 61 },
];
const MSGS = [
  { k: "ig", who: "Tolu A.", text: "Is the brown tote still available? I want 2", ref: "IG-K7Q2", sale: "₦25,000" },
  { k: "status", who: "Chidi O.", text: "How much for the black one in size M?", ref: "ST-M4XP", sale: null },
  { k: "tt", who: "Bisi K.", text: "Saw your video 😍 do you deliver to Abuja?", ref: "TT-9HDA", sale: "₦18,500" },
  { k: "qr", who: "Femi D.", text: "Got your flyer at the fair. Price list pls", ref: "QR-2WZN", sale: null },
  { k: "ig", who: "Ada N.", text: "Hi! I'd like to order the mini bag", ref: "IG-H26Z", sale: "₦32,000" },
];

export function HeroStage() {
  const [i, setI] = useState(0);
  const [counts, setCounts] = useState(SOURCES.map((s) => s.base));
  const [revenue, setRevenue] = useState(1_284_500);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => x + 1), 2600);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (i === 0) return;
    const m = MSGS[i % MSGS.length];
    setCounts((c) => c.map((v, j) => (SOURCES[j].k === m.k ? v + 1 : v)));
    if (m.sale) setRevenue((r) => r + Number(m.sale!.replace(/\D/g, "")));
  }, [i]);

  const visible = [0, 1, 2].map((d) => MSGS[(i - d + MSGS.length * 10) % MSGS.length]).reverse();
  const current = MSGS[i % MSGS.length];

  return (
    <div className="relative mx-auto w-full max-w-[1120px]">
      {/* glow under stage */}
      <div className="pointer-events-none absolute inset-x-[10%] -bottom-10 h-40 rounded-full bg-brand/25 blur-[90px]" />
      <div className="glass noise relative overflow-hidden rounded-[30px] p-3 sm:p-4">
        <div className="relative overflow-hidden rounded-[22px] border border-line bg-[#070b0a]">
          <div className="bg-dots absolute inset-0 opacity-60" />
          {/* window chrome */}
          <div className="relative flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex gap-1.5">{[0, 1, 2].map((d) => <span key={d} className="h-2.5 w-2.5 rounded-full bg-white/10" />)}</div>
            <p className="font-mono text-[11px] text-muted">aethronlink.com/amakabags</p>
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-brand"><span className="relative flex h-1.5 w-1.5"><span className="ping-soft absolute inset-0 rounded-full bg-brand" /><span className="relative h-1.5 w-1.5 rounded-full bg-brand" /></span>LIVE</p>
          </div>

          {/* Desktop: sources → core → phone, joined by animated beams */}
          <div className="relative hidden aspect-[1000/440] md:block">
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 440" aria-hidden>
              <defs>
                {SOURCES.map((s) => (
                  <linearGradient key={s.k} id={`b-${s.k}`} x1="0" x2="1">
                    <stop offset="0" stopColor={channelColor(s.k)} stopOpacity=".05" />
                    <stop offset=".5" stopColor={channelColor(s.k)} stopOpacity=".6" />
                    <stop offset="1" stopColor="#34d399" stopOpacity=".9" />
                  </linearGradient>
                ))}
                <linearGradient id="b-out" x1="0" x2="1"><stop offset="0" stopColor="#34d399" /><stop offset="1" stopColor="#d4f25a" /></linearGradient>
                <filter id="glow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
              </defs>
              {SOURCES.map((s) => {
                const d = `M262 ${s.y} C 380 ${s.y}, 380 220, 470 220`;
                const active = current.k === s.k;
                return (
                  <g key={s.k}>
                    <path d={d} fill="none" stroke={`url(#b-${s.k})`} strokeWidth={active ? 2.2 : 1.2} opacity={active ? 1 : 0.55} style={{ transition: "all .5s" }} />
                    <path d={d} fill="none" stroke={channelColor(s.k)} strokeWidth="1.5" className="beam" opacity={active ? 0.9 : 0.25} />
                    <circle r={active ? 4 : 2.5} fill={channelColor(s.k)} filter="url(#glow)">
                      <animateMotion dur={active ? "1.3s" : "2.6s"} repeatCount="indefinite" path={d} />
                    </circle>
                  </g>
                );
              })}
              <path d="M530 220 L 668 220" stroke="url(#b-out)" strokeWidth="2" fill="none" />
              <path d="M530 220 L 668 220" stroke="#d4f25a" strokeWidth="1.5" fill="none" className="beam" />
              <circle r="4" fill="#d4f25a" filter="url(#glow)"><animateMotion dur="1s" repeatCount="indefinite" path="M530 220 L 668 220" /></circle>
            </svg>

            {SOURCES.map((s, j) => {
              const active = current.k === s.k;
              return (
                <div key={s.k} className={`absolute left-[3%] flex w-[22.5%] -translate-y-1/2 items-center gap-3 rounded-2xl border px-3 py-2.5 transition-all duration-500 ${active ? "border-white/20 bg-white/[.07] shadow-[0_0_40px_-10px_var(--c)]" : "border-line bg-white/[.025]"}`}
                  style={{ top: `${(s.y / 440) * 100}%`, ["--c" as string]: channelColor(s.k) }}>
                  <ChannelIcon k={s.k} size={32} />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-ink">{s.name}</p>
                    <p className="font-mono text-[11px] text-muted"><span className="tabular text-ink-2">{counts[j]}</span> chats</p>
                  </div>
                </div>
              );
            })}

            {/* core */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="relative grid h-[96px] w-[96px] place-items-center">
                <span className="ping-soft absolute inset-0 rounded-[28px] border border-brand/50" />
                <span className="ping-soft absolute inset-0 rounded-[28px] border border-signal/40 [animation-delay:.9s]" />
                <div className="relative grid h-full w-full place-items-center rounded-[28px] border border-white/15 bg-gradient-to-b from-white/10 to-white/[.02] shadow-[0_0_60px_-10px_rgba(52,211,153,.6)] backdrop-blur">
                  <Mark size={44} />
                </div>
              </div>
              <p className="mt-3 text-center font-mono text-[10.5px] uppercase tracking-[.16em] text-muted">tags every chat</p>
            </div>

            {/* phone */}
            <div className="absolute right-[3.5%] top-1/2 w-[29%] -translate-y-1/2">
              <Phone msgs={visible} current={current} key={i} />
            </div>

            {/* revenue chip */}
            <div className="absolute right-[34%] top-[6%] rounded-2xl border border-white/10 bg-black/40 px-4 py-2.5 backdrop-blur">
              <p className="font-mono text-[10.5px] uppercase tracking-[.14em] text-muted">Revenue · 30d</p>
              <p className="font-display text-money text-[22px] font-semibold tabular">₦{revenue.toLocaleString("en")}</p>
            </div>
          </div>

          {/* Mobile: phone + chips */}
          <div className="relative space-y-4 p-4 md:hidden">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {SOURCES.map((s, j) => (
                <div key={s.k} className={`flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 transition ${current.k === s.k ? "border-white/25 bg-white/[.08]" : "border-line"}`}>
                  <ChannelIcon k={s.k} size={22} /><span className="font-mono text-[11px] text-ink-2 tabular">{counts[j]}</span>
                </div>
              ))}
            </div>
            <Phone msgs={visible} current={current} key={`m${i}`} />
            <div className="flex items-center justify-between rounded-2xl border border-line bg-white/[.03] px-4 py-3">
              <p className="font-mono text-[10.5px] uppercase tracking-[.14em] text-muted">Revenue · 30d</p>
              <p className="font-display text-money text-xl font-semibold tabular">₦{revenue.toLocaleString("en")}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Phone({ msgs, current }: { msgs: typeof MSGS; current: (typeof MSGS)[number] }) {
  return (
    <div className="float-slow relative mx-auto w-full max-w-[300px] rounded-[34px] border border-white/15 bg-gradient-to-b from-[#1a2220] to-[#0b100e] p-[7px] shadow-[0_40px_80px_-30px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.04)_inset]">
      <div className="overflow-hidden rounded-[28px] bg-[#0b1411]">
        <div className="flex items-center gap-2.5 border-b border-white/5 bg-[#101a17] px-3.5 pb-2.5 pt-4">
          <div className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-signal to-brand text-[12px] font-bold text-canvas">A</div>
          <div className="min-w-0 flex-1"><p className="truncate text-[12.5px] font-medium text-ink">Amaka Bags</p><p className="text-[10px] text-brand">3 new chats</p></div>
        </div>
        <div className="flex h-[236px] flex-col justify-end gap-2 overflow-hidden p-2.5 [mask-image:linear-gradient(180deg,transparent,#000_22%)]">
          {msgs.map((m, idx) => {
            const last = idx === msgs.length - 1;
            return (
              <div key={m.ref + idx} className={`max-w-[92%] rounded-2xl rounded-bl-md border border-white/[.06] bg-[#16231f] px-3 py-2 ${last ? "slide-in" : "opacity-60"}`}>
                <p className="text-[10px] font-medium" style={{ color: channelColor(m.k) }}>{m.who}</p>
                <p className="text-[11.5px] leading-snug text-ink-2">{m.text}</p>
                <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-signal/10 px-1.5 py-0.5 font-mono text-[10px] text-signal ring-1 ring-inset ring-signal/25">ref {m.ref}</p>
              </div>
            );
          })}
        </div>
      </div>
      {current.sale && (
        <div className="slide-in absolute -bottom-5 -left-8 flex items-center gap-2.5 rounded-2xl border border-brand/30 bg-[#0d1a15]/95 px-3 py-2 shadow-[0_20px_40px_-15px_rgba(52,211,153,.5)] backdrop-blur">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-[13px] font-bold text-canvas">₦</span>
          <div><p className="text-[11px] text-muted">Sale logged · {current.ref}</p><p className="text-[13px] font-semibold text-ink tabular">{current.sale}</p></div>
        </div>
      )}
    </div>
  );
}
