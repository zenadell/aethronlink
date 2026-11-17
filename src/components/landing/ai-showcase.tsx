"use client";
import { useEffect, useRef, useState } from "react";
import { ChannelIcon } from "../channel-icon";
import { BRAND_HOST } from "@/lib/brand";

const STEPS = [
  { k: "capture", title: "Screenshot in. Sale logged.", body: "Drop a bank alert or a chat screenshot. AI reads the amount, the buyer and the ref, and credits the right post.", tint: "#0a9f5c" },
  { k: "post", title: "Posts that carry your link.", body: "Describe the product or snap it. Get three captions in your voice, even in Pidgin, each ending with the tracked link for that channel.", tint: "#6a4dff" },
  { k: "coach", title: "A coach that finds money.", body: "Every morning: the three moves most likely to make you money this week, worked out from your own numbers, in naira.", tint: "#0a7aff" },
  { k: "winback", title: "Sell again to people who already paid.", body: "Your customer book builds itself. When someone goes quiet, AI writes them a personal note. One tap opens WhatsApp.", tint: "#0bb3a8" },
] as const;

const Spark = ({ className = "", size = 15 }) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>;

function Capture() {
  return (
    <div className="relative mx-auto w-full max-w-[420px]">
      <div className="slide-in rounded-[22px] bg-white p-4 shadow-[0_0_0_1px_rgba(0,0,0,.06),0_20px_40px_-20px_rgba(0,0,0,.25)]">
        <div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#00c389] text-[12px] font-bold text-white">O</span><div><p className="text-[12.5px] font-semibold text-ink">Credit Alert</p><p className="text-[11px] text-muted">just now</p></div></div>
        <p className="mt-3 font-mono text-[12.5px] leading-relaxed text-ink-2">Amt: NGN32,500.00<br />Desc: TRF FROM KEMI BALOGUN<br />Ref: IG-K7Q2 tote x1<br />Bal: NGN1,204,000.00</p>
        <div className="scan pointer-events-none absolute inset-x-4 top-4 h-10 rounded-xl bg-gradient-to-b from-transparent via-[#16c07a33] to-transparent" />
      </div>
      <div className="slide-in -mt-3 ml-8 rounded-[22px] bg-white/90 p-4 shadow-[0_0_0_1px_rgba(10,159,92,.18),0_24px_50px_-20px_rgba(10,159,92,.45)] backdrop-blur" style={{ animationDelay: ".5s" }}>
        <p className="flex items-center gap-1.5 text-[12px] font-semibold text-brand"><Spark size={13} /> Read by AI</p>
        <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
          {[["Amount", "₦32,500"], ["Buyer", "Kemi Balogun"], ["Ref", "IG-K7Q2"], ["Credit to", "Instagram bio"]].map(([k, v]) => (
            <div key={k}><p className="text-[11px] text-muted">{k}</p><p className="font-semibold text-ink">{v}</p></div>
          ))}
        </div>
        <p className="mt-3 rounded-xl bg-brand-soft px-3 py-2 text-[12.5px] font-medium text-brand-ink">Logged. Instagram bio just earned you that sale.</p>
      </div>
    </div>
  );
}

function Post() {
  const full = "Your laptop deserves better 💼\nBrown leather tote, fits 15-inch. Handmade in Lagos.\n₦25,000. Delivery nationwide.\n\nTap to order 👇";
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => Math.min(full.length, x + 3)), 30); return () => clearInterval(t); }, [full.length]);
  return (
    <div className="mx-auto w-full max-w-[420px] space-y-3">
      <div className="flex gap-2">{["Friendly", "Premium", "Pidgin"].map((t, i) => <span key={t} className={`rounded-full px-3 py-1 text-[12px] ${i === 0 ? "bg-ink text-white" : "bg-white text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.08)]"}`}>{t}</span>)}</div>
      <div className="rounded-[22px] bg-white p-5 shadow-[0_0_0_1px_rgba(0,0,0,.06),0_20px_40px_-20px_rgba(0,0,0,.25)]">
        <div className="mb-3 flex items-center gap-2"><ChannelIcon k="ig" size={26} /><span className="text-[13px] font-medium text-ink">Instagram</span><span className="ml-auto rounded-full bg-[#f1edff] px-2.5 py-0.5 text-[11.5px] font-medium text-[#5a3fe0]">Story angle</span></div>
        <p className="min-h-[118px] whitespace-pre-wrap text-[14.5px] leading-relaxed text-ink">{full.slice(0, n)}{n < full.length && <span className="caret" />}</p>
        <p className={`mt-1 inline-block rounded-md bg-brand-soft px-1.5 py-0.5 font-mono text-[12.5px] font-medium text-brand-ink transition-opacity duration-500 ${n >= full.length ? "opacity-100" : "opacity-0"}`}>{BRAND_HOST}/amaka/ig</p>
      </div>
      <p className="text-center text-[12px] text-muted">The tracked link is built in, so this post&apos;s sales are counted automatically.</p>
    </div>
  );
}

function Coach() {
  return (
    <div className="mx-auto w-full max-w-[440px] space-y-2.5">
      {[
        ["Post more where the money is: Trust page", "Each chat there is worth ₦7,710 vs ₦299 from TikTok.", "+₦148K/mo", "#0a9f5c"],
        ["13 past customers have gone quiet", "A personal message to each could bring back about ₦61K.", "+₦61K/mo", "#0bb3a8"],
        ["Post on Saturdays around 6pm", "That's when most of your buyers message you.", "", "#0a7aff"],
      ].map(([t, b, imp, c], i) => (
        <div key={t} className="slide-in flex items-start gap-3 rounded-[20px] bg-white p-4 shadow-[0_0_0_1px_rgba(0,0,0,.05),0_14px_30px_-18px_rgba(0,0,0,.3)]" style={{ animationDelay: `${i * 0.18}s` }}>
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-white" style={{ background: c }}>{i + 1}</span>
          <div className="min-w-0 flex-1"><p className="text-[14px] font-semibold leading-snug text-ink">{t}</p><p className="mt-0.5 text-[12.5px] text-muted">{b}</p></div>
          {imp && <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-[11.5px] font-semibold text-brand-ink">{imp}</span>}
        </div>
      ))}
    </div>
  );
}

function WinBack() {
  return (
    <div className="mx-auto w-full max-w-[400px] overflow-hidden rounded-[26px] bg-[#efeae2] shadow-[0_0_0_1px_rgba(0,0,0,.06),0_24px_50px_-24px_rgba(0,0,0,.35)]">
      <div className="flex items-center gap-3 bg-white/85 px-4 py-3 backdrop-blur"><span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-b from-[#ece9ff] to-[#ddd6ff] text-[13px] font-semibold text-[#5a3fe0]">T</span><div><p className="text-[14px] font-semibold text-ink">Tunde Bakare</p><p className="text-[11.5px] text-muted">3 orders · last one 41 days ago</p></div></div>
      <div className="space-y-2 p-4">
        <div className="slide-in ml-auto max-w-[88%] rounded-[16px] rounded-br-[5px] bg-[#d9fdd3] px-3.5 py-2.5 text-[14px] leading-snug text-ink shadow-[0_1px_1px_rgba(0,0,0,.08)]">Hi Tunde! It&apos;s Amaka 😊 Hope the mini bags are still serving you well. We just restocked the tan bucket bag you asked about in August. Want me to send pictures?<p className="mt-1 text-right text-[10.5px] text-[#667781]">9:41 ✓✓</p></div>
        <div className="slide-in max-w-[70%] rounded-[16px] rounded-bl-[5px] bg-white px-3.5 py-2.5 text-[14px] text-ink shadow-[0_1px_1px_rgba(0,0,0,.08)]" style={{ animationDelay: "1.4s" }}>Yes please!! Send 🙏<p className="mt-1 text-right text-[10.5px] text-[#667781]">9:43</p></div>
      </div>
    </div>
  );
}

export function AiShowcase() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % STEPS.length), 6000);
    return () => clearInterval(t);
  }, [paused]);
  const s = STEPS[i];
  return (
    <div ref={box} className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-14" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="space-y-2" role="tablist" aria-label="AI features">
        {STEPS.map((x, j) => (
          <button key={x.k} role="tab" aria-selected={i === j} onClick={() => setI(j)}
            className={`relative block w-full overflow-hidden rounded-[24px] p-5 text-left transition duration-500 sm:p-6 ${i === j ? "bg-white shadow-[0_0_0_1px_rgba(0,0,0,.05),0_20px_40px_-24px_rgba(0,0,0,.3)]" : "hover:bg-white/60"}`}>
            <p className={`text-[20px] font-semibold tracking-[-0.025em] transition-colors sm:text-[22px] ${i === j ? "text-ink" : "text-black/35"}`}>{x.title}</p>
            <div className={`grid transition-[grid-template-rows,opacity] duration-500 ${i === j ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <p className="overflow-hidden pt-2 text-[15.5px] leading-relaxed text-muted">{x.body}</p>
            </div>
            {i === j && !paused && <span key={i} className="grow-x absolute bottom-0 left-0 h-[3px] w-full origin-left" style={{ background: x.tint, animationDuration: "6s", animationTimingFunction: "linear" }} />}
          </button>
        ))}
      </div>
      <div className="relative min-h-[440px] overflow-hidden rounded-[36px] bg-gradient-to-b from-white to-[#f5f5f7] p-6 shadow-[inset_0_0_0_1px_rgba(0,0,0,.05)] sm:p-10">
        <div className="wash live" aria-hidden>
          <span className="left-[-10%] top-[-10%] h-[300px] w-[300px] transition-colors duration-1000" style={{ background: `${s.tint}33` }} />
          <span className="bottom-[-12%] right-[-8%] h-[300px] w-[340px] bg-[#e4dcff]" />
        </div>
        <div className="relative grid min-h-[380px] place-items-center" key={s.k}>
          {s.k === "capture" ? <Capture /> : s.k === "post" ? <Post /> : s.k === "coach" ? <Coach /> : <WinBack />}
        </div>
      </div>
    </div>
  );
}
