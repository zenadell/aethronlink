"use client";
import { useEffect, useState } from "react";
import { ChannelIcon, channelColor } from "../channel-icon";
import { Mark } from "../ui";
import { BRAND_HOST } from "@/lib/brand";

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
      
      <div className="panel relative overflow-hidden rounded-[32px] p-2.5 sm:p-3">
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-b from-[#fbfbfd] to-[#f3f4f6]">
          
          {/* window chrome */}
          <div className="relative flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex gap-1.5">{["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} className="h-3 w-3 rounded-full" style={{ background: c }} />)}</div>
            <p className="rounded-full bg-black/[.04] px-4 py-1 text-[12px] text-muted">{BRAND_HOST}/amakabags</p>
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-brand"><span className="relative flex h-1.5 w-1.5"><span className="ping-soft absolute inset-0 rounded-full bg-brand" /><span className="relative h-1.5 w-1.5 rounded-full bg-brand" /></span>LIVE</p>
          </div>

          {/* Desktop: sources → core → phone, joined by animated beams */}
          <div className="relative hidden aspect-[1000/440] md:block">
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 440" aria-hidden>
              <defs>
                {SOURCES.map((s) => (
                  <linearGradient key={s.k} id={`b-${s.k}`} x1="0" x2="1">
                    <stop offset="0" stopColor={channelColor(s.k)} stopOpacity=".05" />
                    <stop offset=".5" stopColor={channelColor(s.k)} stopOpacity=".6" />
                    <stop offset="1" stopColor="#0a9f5c" stopOpacity=".9" />
                  </linearGradient>
                ))}
                <linearGradient id="b-out" x1="0" x2="1"><stop offset="0" stopColor="#0a9f5c" /><stop offset="1" stopColor="#16c07a" /></linearGradient>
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
              <path d="M530 220 L 668 220" stroke="#16c07a" strokeWidth="1.5" fill="none" className="beam" />
              <circle r="4" fill="#0a9f5c" filter="url(#glow)"><animateMotion dur="1s" repeatCount="indefinite" path="M530 220 L 668 220" /></circle>
            </svg>

            {SOURCES.map((s, j) => {
              const active = current.k === s.k;
              return (
                <div key={s.k} className={`absolute left-[3%] flex w-[22.5%] -translate-y-1/2 items-center gap-3 rounded-2xl border px-3 py-2.5 transition-all duration-500 ${active ? "border-black/[.06] bg-white shadow-[0_12px_30px_-12px_var(--c)]" : "border-black/[.04] bg-white/60"}`}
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
                <span className="ping-soft absolute inset-0 rounded-[28px] border border-brand/30 [animation-delay:1s]" />
                <div className="relative grid h-full w-full place-items-center rounded-[28px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.05),0_20px_40px_-14px_rgba(10,159,92,.45)]">
                  <Mark size={44} />
                </div>
              </div>
              <p className="mt-3 text-center text-[12px] font-medium text-muted">tags every chat</p>
            </div>

            {/* phone */}
            <div className="absolute right-[3.5%] top-1/2 w-[29%] -translate-y-1/2">
              <Phone msgs={visible} current={current} key={i} />
            </div>

            {/* revenue chip */}
            <div className="absolute right-[34%] top-[6%] lg rounded-2xl px-4 py-2.5">
              <p className="text-[12px] font-medium text-muted">Revenue · 30 days</p>
              <p className="text-[22px] font-semibold tracking-[-0.02em] tabular text-ink">₦{revenue.toLocaleString("en")}</p>
            </div>
          </div>

          {/* Mobile: phone + chips */}
          <div className="relative space-y-4 p-4 md:hidden">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {SOURCES.map((s, j) => (
                <div key={s.k} className={`flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 transition ${current.k === s.k ? "border-black/[.08] bg-white shadow-sm" : "border-black/[.04] bg-white/50"}`}>
                  <ChannelIcon k={s.k} size={22} /><span className="text-[12px] font-medium text-ink-2 tabular">{counts[j]}</span>
                </div>
              ))}
            </div>
            <Phone msgs={visible} current={current} key={`m${i}`} />
            <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-[12px] font-medium text-muted">Revenue · 30 days</p>
              <p className="text-xl font-semibold tabular text-ink">₦{revenue.toLocaleString("en")}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Phone({ msgs, current }: { msgs: typeof MSGS; current: (typeof MSGS)[number] }) {
  return (
    <div className="float-slow relative mx-auto w-full max-w-[300px] rounded-[40px] bg-gradient-to-b from-[#e6e6ea] to-[#bcbcc2] p-[7px] shadow-[0_0_0_1px_rgba(0,0,0,.06),0_30px_60px_-24px_rgba(0,0,0,.3)]">
      <div className="overflow-hidden rounded-[33px] bg-[#f6f6f8]">
        <div className="flex items-center gap-2.5 border-b border-black/[.05] bg-white px-3.5 pb-2.5 pt-4">
          <div className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] text-[12px] font-semibold text-white">A</div>
          <div className="min-w-0 flex-1"><p className="truncate text-[12.5px] font-medium text-ink">Amaka Bags</p><p className="text-[10px] text-brand">3 new chats</p></div>
        </div>
        <div className="flex h-[236px] flex-col justify-end gap-2 overflow-hidden p-2.5 [mask-image:linear-gradient(180deg,transparent,#000_22%)]">
          {msgs.map((m, idx) => {
            const last = idx === msgs.length - 1;
            return (
              <div key={m.ref + idx} className={`max-w-[92%] rounded-2xl rounded-bl-md bg-white px-3 py-2 shadow-[0_1px_1px_rgba(0,0,0,.06)] ${last ? "slide-in" : "opacity-70"}`}>
                <p className="text-[10px] font-medium" style={{ color: channelColor(m.k) }}>{m.who}</p>
                <p className="text-[11.5px] leading-snug text-ink">{m.text}</p>
                <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] text-brand-ink">ref {m.ref}</p>
              </div>
            );
          })}
        </div>
      </div>
      {current.sale && (
        <div className="slide-in absolute -bottom-5 -left-8 flex items-center gap-2.5 lg rounded-2xl px-3 py-2">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-[13px] font-semibold text-white">₦</span>
          <div><p className="text-[11px] text-muted">Sale logged · {current.ref}</p><p className="text-[13px] font-semibold text-ink tabular">{current.sale}</p></div>
        </div>
      )}
    </div>
  );
}
