"use client";
import { useEffect, useState } from "react";
import { ChannelIcon, channelColor } from "../channel-icon";
import { Parallax } from "./scroll-fx";

const MSGS = [
  { k: "ig", who: "Tolu A.", text: "Is the brown tote still available? I want 2", ref: "IG-K7Q2", sale: 25000 },
  { k: "status", who: "Chidi O.", text: "How much for the black one in size M?", ref: "ST-M4XP", sale: 0 },
  { k: "tt", who: "Bisi K.", text: "Saw your video, do you deliver to Abuja?", ref: "TT-9HDA", sale: 18500 },
  { k: "qr", who: "Femi D.", text: "Got your flyer at the fair. Price list please", ref: "QR-2WZN", sale: 0 },
  { k: "ig", who: "Ada N.", text: "Hi! I'd like to order the mini bag", ref: "IG-H26Z", sale: 32000 },
];
const NAMES: Record<string, string> = { ig: "Instagram bio", status: "WhatsApp Status", tt: "TikTok video", qr: "Flyer QR code" };

export function HeroPhone() {
  const [i, setI] = useState(0);
  const [rev, setRev] = useState(302500);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => x + 1), 2800);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (i) { const m = MSGS[i % MSGS.length]; if (m.sale) setRev((r) => r + m.sale); } }, [i]);
  const cur = MSGS[i % MSGS.length];
  const shown = [2, 1, 0].map((d) => MSGS[(i - d + 50) % MSGS.length]);

  return (
    <div className="relative mx-auto h-[640px] w-full max-w-[1080px] sm:h-[700px]">
      {/* soft colour behind the glass so the refraction has something to bend */}
      <div className="wash" aria-hidden>
        <span className="left-[18%] top-[18%] h-[360px] w-[360px] bg-[#9be7c4]" />
        <span className="right-[16%] top-[30%] h-[320px] w-[340px] bg-[#a9d4ff]" />
        <span className="left-[40%] bottom-[6%] h-[260px] w-[320px] bg-[#ffd6e4] opacity-60" />
      </div>

      {/* iPhone */}
      <div className="absolute left-1/2 top-0 w-[300px] -translate-x-1/2 sm:w-[318px]">
        <div className="rounded-[56px] bg-gradient-to-b from-[#e6e6ea] via-[#cfcfd4] to-[#b8b8be] p-[10px] shadow-[0_0_0_1px_rgba(0,0,0,.08),0_50px_100px_-30px_rgba(0,0,0,.35),0_30px_60px_-40px_rgba(0,0,0,.4),inset_0_1px_1px_rgba(255,255,255,.9)]">
          <div className="relative overflow-hidden rounded-[46px] bg-[#f6f6f8] shadow-[inset_0_0_0_1px_rgba(0,0,0,.6)]">
            <div className="absolute left-1/2 top-3 z-20 h-[30px] w-[100px] -translate-x-1/2 rounded-full bg-black" />
            <div className="flex items-center justify-between px-8 pb-1 pt-4 text-[12.5px] font-semibold text-ink"><span>9:41</span><span className="flex gap-1"><span className="h-2.5 w-4 rounded-sm bg-ink" /></span></div>
            <div className="flex items-center gap-3 border-b border-black/[.06] bg-white/80 px-4 pb-3 pt-5 backdrop-blur">
              <span className="text-[22px] leading-none text-brand">‹</span>
              <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] text-[14px] font-semibold text-white">A</div>
              <div><p className="text-[14.5px] font-semibold text-ink">Amaka Bags</p><p className="text-[11.5px] text-brand">3 new chats</p></div>
            </div>
            <div className="flex h-[440px] flex-col justify-end gap-2.5 overflow-hidden px-3 pb-3 [mask-image:linear-gradient(180deg,transparent,#000_18%)] sm:h-[470px]">
              {shown.map((m, idx) => (
                <div key={m.ref + i + idx} className={`max-w-[86%] rounded-[20px] rounded-bl-[6px] bg-white px-3.5 py-2.5 shadow-[0_1px_1px_rgba(0,0,0,.06)] ${idx === 2 ? "slide-in" : ""}`}>
                  <p className="text-[11.5px] font-semibold" style={{ color: channelColor(m.k) }}>{m.who}</p>
                  <p className="text-[14px] leading-snug text-ink">{m.text}</p>
                  <span className="mt-1.5 inline-block rounded-md bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] font-medium text-brand-ink">ref {m.ref}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 border-t border-black/[.05] bg-white/90 px-3 pb-6 pt-2.5">
              <div className="flex-1 rounded-full bg-[#f0f0f3] px-4 py-2 text-[13px] text-faint">Message</div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating liquid-glass cards (desktop) */}
      <Parallax speed={0.08} className="absolute left-[2%] top-[10%] hidden w-[280px] lg:block">
        <div className="lg float rounded-[26px] p-5">
          <span className="lg-refract absolute inset-0 -z-10 rounded-[inherit]" />
          <p className="text-[13px] font-medium text-muted">Revenue this week</p>
          <p className="mt-1 text-[34px] font-semibold tracking-[-0.03em] tabular text-ink">₦{rev.toLocaleString("en")}</p>
          <div className="mt-4 flex h-14 items-end gap-1.5">
            {[38, 52, 44, 70, 58, 86, 100].map((h, k) => <span key={k} className="flex-1 rounded-[5px]" style={{ height: `${h}%`, background: k === 6 ? "linear-gradient(#16c07a,#0a9f5c)" : "rgba(10,159,92,.18)" }} />)}
          </div>
        </div>
      </Parallax>

      <Parallax speed={-0.06} className="absolute right-[1%] top-[6%] hidden w-[270px] lg:block">
        <div className="lg rounded-[22px] p-4">
          <span className="lg-refract absolute inset-0 -z-10 rounded-[inherit]" />
          <p className="mb-3 text-[13px] font-medium text-muted">Chats by channel</p>
          {(["ig", "status", "tt"] as const).map((k, j) => (
            <div key={k} className={`flex items-center gap-3 rounded-xl px-1.5 py-1.5 transition-colors duration-500 ${cur.k === k ? "bg-white/80" : ""}`}>
              <ChannelIcon k={k} size={30} />
              <span className="flex-1 text-[14px] text-ink">{NAMES[k]}</span>
              <span className="tabular text-[13px] font-medium text-ink-2">{[412, 286, 538][j] + (i % 7)}</span>
            </div>
          ))}
        </div>
      </Parallax>

      <Parallax speed={0.1} className="absolute right-[4%] top-[50%] hidden w-[290px] lg:block">
        {cur.sale ? (
          <div key={i} className="lg slide-in flex items-center gap-3.5 rounded-[22px] p-4">
            <span className="lg-refract absolute inset-0 -z-10 rounded-[inherit]" />
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] text-[17px] font-semibold text-white shadow-[0_6px_16px_-6px_rgba(10,159,92,.8)]">₦</span>
            <div><p className="text-[12.5px] text-muted">Sale logged · {NAMES[cur.k]}</p><p className="text-[19px] font-semibold tracking-[-0.02em] tabular text-ink">+₦{cur.sale.toLocaleString("en")}</p></div>
          </div>
        ) : (
          <div key={i} className="lg slide-in flex items-center gap-3.5 rounded-[22px] p-4">
            <span className="lg-refract absolute inset-0 -z-10 rounded-[inherit]" />
            <ChannelIcon k={cur.k} size={44} />
            <div><p className="text-[12.5px] text-muted">New chat · {cur.ref}</p><p className="text-[16px] font-semibold text-ink">from {NAMES[cur.k]}</p></div>
          </div>
        )}
      </Parallax>

      <Parallax speed={-0.1} className="absolute bottom-[12%] left-[6%] hidden w-[250px] lg:block">
        <div className="lg flex items-center gap-3 rounded-[22px] p-4">
          <span className="lg-refract absolute inset-0 -z-10 rounded-[inherit]" />
          <span className="relative grid h-10 w-10 place-items-center rounded-full bg-brand-soft text-brand">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>
          </span>
          <div><p className="text-[15px] font-semibold text-ink">Ban shield on</p><p className="text-[12.5px] text-muted">Backup number ready</p></div>
        </div>
      </Parallax>
    </div>
  );
}
