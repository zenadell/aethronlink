"use client";
import { useEffect, useRef, useState } from "react";
import { Threads } from "./threads";

/** Adds "on" once the element scrolls into view (once). */
function useInView<T extends HTMLElement>(margin = "-12% 0px") {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return { ref, on };
}

const card = "relative h-[260px] overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#16231c,#0e1612)] shadow-[inset_0_0_0_1px_rgba(255,255,255,.1),inset_0_1px_0_rgba(255,255,255,.08),0_40px_90px_-40px_rgba(0,196,106,.35)] sm:h-[300px]";
const G = "#00c46a";

/* ── 01 · One link opens everything ── */
function VisLink({ on }: { on: boolean }) {
  const items = [["Products", "#c79a6b"], ["Instagram", "#e1306c"], ["TikTok", "#ffffff"], ["Facebook", "#1877f2"], ["Website", "#9b6cff"], ["WhatsApp", G]];
  return (
    <div className={card}>
      <div className="absolute inset-0 grid place-items-center">
        <div className={`z-10 rounded-full bg-white px-5 py-2.5 text-[14px] font-medium text-[#06140c] shadow-[0_0_60px_rgba(0,196,106,.35)] transition duration-700 ${on ? "scale-100 opacity-100" : "scale-90 opacity-0"}`}>knotfy.com/<b className="font-semibold">amakabags</b></div>
      </div>
      {items.map(([t, c], i) => {
        const ang = (i / items.length) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(ang) * 118, y = Math.sin(ang) * 88;
        return (
          <div key={t} className="absolute left-1/2 top-1/2 transition-all duration-[900ms] ease-[cubic-bezier(.16,1,.3,1)]" style={{ transform: on ? `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))` : "translate(-50%,-50%) scale(.4)", opacity: on ? 1 : 0, transitionDelay: `${300 + i * 90}ms` }}>
            <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/[.06] px-3 py-1.5 text-[12px] text-white/80 shadow-[inset_0_0_0_1px_rgba(255,255,255,.09)]"><span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />{t}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ── 02 · A page buyers trust ── */
function VisTrust({ on }: { on: boolean }) {
  const rows = [["Delivers to", "Lagos, Abuja, nationwide"], ["Delivery time", "1–2 days in Lagos"], ["Payment", "Transfer or pay on delivery"], ["Refunds", "Full refund within 3 days"]];
  return (
    <div className={`${card} p-5 sm:p-6`}>
      <p className="font-mono text-[10.5px] uppercase tracking-[.2em] text-white/40">Your promises to buyers</p>
      <div className="mt-4 space-y-2.5">
        {rows.map(([a, b], i) => (
          <div key={a} className="flex items-center gap-3 rounded-2xl bg-white/[.04] px-3.5 py-2.5 transition-all duration-700" style={{ opacity: on ? 1 : 0, transform: on ? "none" : "translateX(-12px)", transitionDelay: `${200 + i * 160}ms` }}>
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#00c46a] text-[11px] font-bold text-[#04120a]">✓</span>
            <span className="min-w-0 flex-1 text-[13px]"><span className="text-white/45">{a}</span> <span className="text-white/90">{b}</span></span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 03 · Which post made the money ── */
function VisMoney({ on }: { on: boolean }) {
  const rows = [["Instagram bio", 92, "₦184,000"], ["WhatsApp Status", 54, "₦96,000"], ["TikTok", 34, "₦61,000"], ["Facebook", 20, "₦37,000"]] as const;
  return (
    <div className={`${card} p-5 sm:p-6`}>
      <p className="font-mono text-[10.5px] uppercase tracking-[.2em] text-white/40">This week</p>
      <p className="mt-1 text-[28px] font-medium tracking-[-0.04em] text-white">₦378,000</p>
      <div className="mt-4 space-y-3.5">
        {rows.map(([t, w, v], i) => (
          <div key={t}>
            <div className="flex justify-between text-[12px]"><span className="text-white/55">{t}</span><span className="font-mono text-white/85">{v}</span></div>
            <div className="mt-1.5 h-1.5 rounded-full bg-white/[.06]"><div className="h-1.5 rounded-full bg-[#00c46a] transition-all duration-[1200ms] ease-[cubic-bezier(.16,1,.3,1)]" style={{ width: on ? `${w}%` : "0%", transitionDelay: `${250 + i * 120}ms` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 04 · A sale logged from a payment screenshot ── */
function VisSale({ on }: { on: boolean }) {
  return (
    <div className={`${card} grid place-items-center`}>
      <div className="relative w-[230px]">
        <div className="rounded-[20px] bg-white p-4 text-[#111] shadow-2xl transition duration-700" style={{ transform: on ? "rotate(-4deg) translateY(-8px)" : "rotate(0) translateY(20px)", opacity: on ? 1 : 0 }}>
          <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-black/40">Transfer successful</p>
          <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em]">₦25,000.00</p>
          <p className="mt-2 text-[11px] text-black/50">From Chioma A. · 10:42</p>
          <div className="mt-3 h-px bg-black/10" />
          <p className="mt-2 text-[10.5px] text-black/40">Ref KN-IG-4F2A</p>
        </div>
        <div className="absolute -bottom-6 -right-6 flex items-center gap-2 rounded-full bg-[#00c46a] px-3.5 py-2 text-[12.5px] font-semibold text-[#04120a] shadow-[0_10px_30px_-8px_rgba(0,196,106,.8)] transition-all duration-700" style={{ opacity: on ? 1 : 0, transform: on ? "scale(1)" : "scale(.6)", transitionDelay: "700ms" }}>✓ Sale logged · from Instagram</div>
      </div>
    </div>
  );
}

/* ── 05 · Ban switch ── */
function VisBan({ on }: { on: boolean }) {
  const [flip, setFlip] = useState(false);
  useEffect(() => { if (!on) return; const t = setTimeout(() => setFlip(true), 900); return () => clearTimeout(t); }, [on]);
  return (
    <div className={`${card} grid place-items-center p-6`}>
      <div className="w-full max-w-[300px] space-y-3">
        {[["Main number", "+234 803 ••• 4521", !flip], ["Backup number", "+234 905 ••• 1180", flip]].map(([a, b, live]) => (
          <div key={a as string} className={`flex items-center justify-between rounded-2xl px-4 py-3.5 transition-all duration-500 ${live ? "bg-white/[.08] shadow-[inset_0_0_0_1px_rgba(0,196,106,.45)]" : "bg-white/[.03] opacity-55"}`}>
            <span><span className="block text-[11px] text-white/45">{a}</span><span className="font-mono text-[13px] text-white/90">{b}</span></span>
            <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${live ? "bg-[#00c46a] text-[#04120a]" : "bg-white/10 text-white/50"}`}>{live ? "LIVE" : a === "Main number" && flip ? "BANNED" : "READY"}</span>
          </div>
        ))}
        <p className="pt-1 text-center text-[12px] text-white/45 transition-opacity duration-500" style={{ opacity: flip ? 1 : 0 }}>Every link you ever shared now opens your backup.</p>
      </div>
    </div>
  );
}

/* ── 06 · AI writes the post ── */
function VisWrite({ on }: { on: boolean }) {
  const full = "New in: The Lagos Tote 👜 Handmade leather, fits your laptop. ₦25,000 with free delivery in Lagos. Tap the link to order on WhatsApp.";
  const [n, setN] = useState(0);
  useEffect(() => { if (!on) return; let i = 0; const t = setInterval(() => { i += 2; setN(i); if (i >= full.length) clearInterval(t); }, 28); return () => clearInterval(t); }, [on, full.length]);
  return (
    <div className={`${card} p-5 sm:p-6`}>
      <div className="flex items-center gap-2 rounded-2xl bg-white/[.04] px-3.5 py-2.5 text-[13px] text-white/60"><span className="font-mono text-[10.5px] uppercase tracking-[.18em] text-white/35">You</span>new bags in, 25k, free delivery lagos</div>
      <div className="mt-3 rounded-2xl bg-white/[.07] p-4 text-[14px] leading-relaxed text-white/90 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]">
        <span className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[.18em] text-[#00c46a]">Knotfy writes</span>
        {full.slice(0, n)}<span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-[#00c46a]" />
      </div>
    </div>
  );
}

const STAGES = [
  { n: "01", title: "One link for everything", body: "knotfy.com/yourname opens your business page: your logo, product photos, every social and a button to order on WhatsApp. Put it in every bio.", Vis: VisLink },
  { n: "02", title: "A page buyers trust", body: "Delivery, payment and your refund promise, right there before anyone messages you. Fewer “are you real?” chats, more orders.", Vis: VisTrust },
  { n: "03", title: "See which post made the money", body: "Every place you post gets its own link. Knotfy shows which one brought each chat and each sale, so you post more of what works.", Vis: VisMoney },
  { n: "04", title: "Log a sale in seconds", body: "Paste a payment screenshot and it's recorded, with where the buyer came from. Your customer list and weekly money report build themselves.", Vis: VisSale },
  { n: "05", title: "Never lose buyers to a ban", body: "If WhatsApp bans your number, one tap moves every link you've ever shared to your backup. Buyers still reach you.", Vis: VisBan },
  { n: "06", title: "Posts that write themselves", body: "Type a few words and get a caption or Status post that sells, in your voice, in seconds.", Vis: VisWrite },
];

function Stage({ s, i }: { s: (typeof STAGES)[number]; i: number }) {
  const { ref, on } = useInView<HTMLDivElement>();
  const flip = i % 2 === 1;
  return (
    <div ref={ref} className="grid items-center gap-8 border-t border-white/[.09] py-14 sm:py-20 lg:grid-cols-2 lg:gap-16">
      <div className={`transition-all duration-1000 ease-[cubic-bezier(.16,1,.3,1)] ${flip ? "lg:order-2" : ""}`} style={{ opacity: on ? 1 : 0, transform: on ? "none" : "translateY(24px)", filter: on ? "none" : "blur(6px)" }}>
        <p className="inline-flex rounded-full bg-[#00c46a]/12 px-2.5 py-1 font-mono text-[11.5px] tracking-[.18em] text-[#5cf0a6] shadow-[inset_0_0_0_1px_rgba(0,196,106,.3)]">{s.n}</p>
        <h3 className="mt-4 text-[32px] font-medium leading-[1.05] tracking-[-0.04em] text-white sm:text-[44px]">{s.title}</h3>
        <p className="mt-4 max-w-[440px] text-[16.5px] leading-relaxed text-white/70">{s.body}</p>
      </div>
      <div className={`relative transition-all delay-150 duration-1000 ease-[cubic-bezier(.16,1,.3,1)] ${flip ? "lg:order-1" : ""}`} style={{ opacity: on ? 1 : 0, transform: on ? "none" : "translateY(40px) scale(.98)" }}>
        <div aria-hidden className="pointer-events-none absolute -inset-16 rounded-full bg-[radial-gradient(closest-side,rgba(0,196,106,.22),transparent)] blur-2xl" />
        <div className="relative"><s.Vis on={on} /></div>
      </div>
    </div>
  );
}

/** Below the launch screen: what Knotfy does today, one stage at a time, then a last call to join. */
export function LaunchFeatures({ serifClass, onJoinClick, countdown, joined, nameReserved, total }: { serifClass: string; onJoinClick: () => void; countdown: string | null; joined: boolean; nameReserved: boolean; total: number | null }) {
  const head = useInView<HTMLDivElement>();
  const end = useInView<HTMLDivElement>();
  return (
    <section id="inside" className="relative overflow-hidden text-white">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[620px] opacity-60 [mask-image:linear-gradient(180deg,transparent,black_25%,black_55%,transparent)]"><Threads /></div>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_40%_at_50%_0%,rgba(0,196,106,.16),transparent_70%),radial-gradient(ellipse_50%_30%_at_0%_45%,rgba(0,196,106,.08),transparent_70%),radial-gradient(ellipse_50%_30%_at_100%_70%,rgba(0,196,106,.08),transparent_70%)]" />
      <div className="relative mx-auto max-w-[1100px] px-5 pb-10 pt-24 sm:px-8 sm:pt-32">
      <div ref={head.ref} className="relative mx-auto max-w-[720px] text-center transition-all duration-1000 ease-[cubic-bezier(.16,1,.3,1)]" style={{ opacity: head.on ? 1 : 0, transform: head.on ? "none" : "translateY(24px)" }}>
        <p className="font-mono text-[11px] uppercase tracking-[.24em] text-white/45">What&apos;s inside</p>
        <h2 className="mt-5 text-[38px] font-medium leading-[1.04] tracking-[-0.045em] sm:text-[60px]">Everything your business needs, <span className={`${serifClass} font-normal tracking-[-0.02em] text-[#7dffbf]`}>in one link.</span></h2>
        <p className="mx-auto mt-5 max-w-[520px] text-[16.5px] leading-relaxed text-white/70">Here&apos;s what opens on launch day, for anyone who sells on WhatsApp, Instagram and TikTok.</p>
      </div>
      <div className="mt-16 sm:mt-20">{STAGES.map((s, i) => <Stage key={s.n} s={s} i={i} />)}</div>
      <div ref={end.ref} className="relative overflow-hidden rounded-[32px] border border-white/[.1] bg-[#0b120e] px-6 py-16 text-center shadow-[inset_0_1px_0_rgba(255,255,255,.06),0_60px_120px_-60px_rgba(0,196,106,.45)] transition-all duration-1000 ease-[cubic-bezier(.16,1,.3,1)] sm:px-12 sm:py-24" style={{ opacity: end.on ? 1 : 0, transform: end.on ? "none" : "translateY(24px)" }}>
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-70"><Threads /></div>
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_60%_at_50%_45%,rgba(11,18,14,.94),rgba(11,18,14,.6)_60%,transparent_100%)]" />
        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/[.06] py-1.5 pl-2 pr-3.5 text-[12.5px] text-white/75 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]">
            <span className="grid h-5 place-items-center rounded-full bg-[#00c46a] px-2 text-[10.5px] font-semibold text-[#04120a]">Early</span>
            {countdown ? `Doors open in ${countdown}` : "Early access"}
          </p>
          <h2 className="mt-6 text-[46px] font-medium leading-[1] tracking-[-0.045em] sm:text-[80px]">Be <span className={`${serifClass} font-normal tracking-[-0.02em] text-[#7dffbf]`}>first</span> in.</h2>
          <p className="mx-auto mt-5 max-w-[460px] text-[16.5px] leading-relaxed text-white/70">Join the waitlist today and walk in before everyone else on launch day.</p>

          <div className="mx-auto mt-10 grid max-w-[820px] gap-3 text-left sm:grid-cols-3">
            {([
              ["M4 7h16M4 12h10M4 17h6", "Claim your name", "Reserve knotfy.com/yourname before anyone else can take it."],
              ["M5 12l4 4L19 6", "First through the door", "Invites go out in the order of the list, so earlier means sooner."],
              ["M12 19V5M5 12l7-7 7 7", "Move up the list", "Every friend who joins with your link moves you closer to the front."],
            ] as const).map(([d, t, b], i) => (
              <div key={t} className="rounded-[22px] bg-white/[.04] p-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] backdrop-blur-md transition-all duration-700" style={{ opacity: end.on ? 1 : 0, transform: end.on ? "none" : "translateY(16px)", transitionDelay: `${300 + i * 120}ms` }}>
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#00c46a]/15 text-[#5cf0a6] shadow-[inset_0_0_0_1px_rgba(0,196,106,.3)]">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
                </span>
                <p className="mt-4 text-[15.5px] font-medium tracking-[-0.01em] text-white">{t}</p>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/60">{b}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-center gap-4">
            <button type="button" onClick={onJoinClick} className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-medium text-[#050806] shadow-[0_12px_40px_-12px_rgba(255,255,255,.45)] transition hover:bg-white/90 active:scale-[.98]">
              {joined ? (nameReserved ? "Name reserved" : "Reserve your name") : "Join the waitlist"}
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="transition group-hover:translate-x-0.5" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
            {total !== null && total >= 25 && <p className="text-[13px] text-white/50">{total.toLocaleString()} sellers are already waiting</p>}
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
