"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Instrument_Serif } from "next/font/google";
import { LaunchFeatures } from "./launch-features";

const serif = Instrument_Serif({ weight: "400", style: "italic", subsets: ["latin"], display: "swap" });

/** Knotfy's mark: the two linked squares inside the green circle. */
export function KnotfyMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-label="Knotfy">
      <circle cx="100" cy="100" r="100" fill="#00c46a" />
      <g transform="translate(43 43) scale(0.57)" fill="none">
        <rect x="28" y="28" width="98" height="98" rx="22" stroke="#06140c" strokeWidth="26" />
        <rect x="74" y="74" width="98" height="98" rx="22" stroke="#06140c" strokeWidth="26" />
        <path d="M104 74H148" stroke="#00c46a" strokeWidth="40" /><path d="M100 74H152" stroke="#06140c" strokeWidth="26" />
        <path d="M52 126H96" stroke="#00c46a" strokeWidth="40" /><path d="M48 126H100" stroke="#06140c" strokeWidth="26" />
      </g>
    </svg>
  );
}

/* ── Light threads: fine green strands that sway like silk and lean toward the cursor ── */
function Threads() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!; const ctx = c.getContext("2d")!;
    let w = 0, h = 0, raf = 0, t = 0, mx = 0.5, tmx = 0.5;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fit = () => { const d = Math.min(2, window.devicePixelRatio || 1); w = c.clientWidth; h = c.clientHeight; c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    // Many fine strands moving together, so they fold like one sheet of silk; light catches the folds.
    const N = 230;
    const draw = () => {
      t += 0.004;
      mx += (tmx - mx) * 0.035;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const band = 0.5 + Math.sin(t * 0.55) * 0.16 + (mx - 0.5) * 0.3;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        const x0 = -w * 0.08 + u * w * 1.16;
        const near = Math.exp(-Math.pow((u - band) / 0.24, 2));
        const fold = Math.pow(Math.max(0, Math.sin(u * 10 + t * 0.9)), 4); // light on the folds
        const a = 0.05 + near * (0.12 + fold * 0.62);
        const path = new Path2D();
        for (let y = -30; y <= h + 30; y += 18) {
          const k = y / h;
          const x = x0
            + Math.sin(k * 2.1 + u * 4.2 + t * 0.7) * 70 * (0.5 + near)
            + Math.sin(k * 5.3 - t * 1.1 + u * 9) * 18
            + (mx - 0.5) * 140 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) * near;
          if (y === -30) path.moveTo(x, y); else path.lineTo(x, y);
        }
        if (a > 0.16) { ctx.lineWidth = 3.2; ctx.strokeStyle = `rgba(0,196,106,${a * 0.18})`; ctx.stroke(path); }
        ctx.lineWidth = 0.7;
        ctx.strokeStyle = fold > 0.6 && near > 0.5 ? `rgba(190,255,225,${a})` : `rgba(0,196,106,${a})`;
        ctx.stroke(path);
      }
      ctx.globalCompositeOperation = "source-over";
      if (!still) raf = requestAnimationFrame(draw);
    };
    const move = (e: PointerEvent) => { tmx = e.clientX / window.innerWidth; };
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !still) raf = requestAnimationFrame(draw); };
    fit(); draw();
    window.addEventListener("resize", fit); window.addEventListener("pointermove", move); document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", fit); window.removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", vis); };
  }, []);
  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />;
}

/* ── Words that rise softly into place ── */
function Reveal({ text, delay = 0, className = "" }: { text: string; delay?: number; className?: string }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={i} className={`kl-word inline-block ${className}`} style={{ animationDelay: `${delay + i * 70}ms` }}>{w}&nbsp;</span>
      ))}
    </>
  );
}

function useCountdown(at: string | null) {
  const target = useMemo(() => (at ? new Date(at).getTime() : 0), [at]);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = target && now ? Math.max(0, target - now) : 0;
  const p = (n: number) => String(n).padStart(2, "0");
  return { ready: now !== null, done: !!target && now !== null && left === 0, d: p(Math.floor(left / 864e5)), h: p(Math.floor(left / 36e5) % 24), m: p(Math.floor(left / 6e4) % 60), s: p(Math.floor(left / 1e3) % 60) };
}

type Joined = { position: number; code: string; handle: string; total: number; again?: boolean };

const pill = "flex w-full items-center rounded-full bg-[#0d1511]/80 p-1.5 pl-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.12),0_20px_50px_-20px_rgba(0,0,0,.9)] backdrop-blur-2xl transition focus-within:bg-white/[.09] focus-within:shadow-[inset_0_0_0_1px_rgba(255,255,255,.22)]";
const btn = "h-11 shrink-0 rounded-full bg-white px-5 text-[14px] font-medium tracking-[-0.01em] text-[#050806] transition hover:bg-white/90 active:scale-[.98] disabled:opacity-60";

function JoinForm({ onJoined }: { onJoined: (j: Joined) => void }) {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      let ref = ""; try { ref = new URLSearchParams(location.search).get("w") || localStorage.getItem("kn-w-ref") || ""; } catch {}
      const r = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, ref }) });
      const j = await r.json();
      if (!j.ok) { setErr(j.error || "Something went wrong. Try again."); return; }
      try { localStorage.setItem("kn-waitlist", JSON.stringify(j)); } catch {}
      onJoined(j);
    } catch { setErr("No connection. Try again."); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-[420px]">
      <div className={pill}>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" aria-label="Your email address" autoComplete="email" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-white/40" />
        <button disabled={busy} className={btn}>{busy ? "Joining…" : "Join waitlist"}</button>
      </div>
      {err && <p className="mt-2.5 text-center text-[13px] text-[#ff9c9c]">{err}</p>}
    </form>
  );
}

function Joined({ j, onUpdate }: { j: Joined; onUpdate: (j: Joined) => void }) {
  const [handle, setHandle] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const link = `${typeof location !== "undefined" ? location.origin : "https://knotfy.com"}/?w=${j.code}`;
  const msg = `Something new for people who sell online is opening soon. Join the waitlist: ${link}`;
  const reserve = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      const r = await fetch("/api/waitlist/handle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: j.code, handle }) });
      const x = await r.json();
      if (!x.ok) { setErr(x.error); return; }
      const n = { ...j, handle: x.handle }; try { localStorage.setItem("kn-waitlist", JSON.stringify(n)); } catch {}
      onUpdate(n);
    } catch { setErr("No connection. Try again."); } finally { setBusy(false); }
  };
  return (
    <div className="kl-in mx-auto w-full max-w-[420px]">
      <p className="font-mono text-[11px] uppercase tracking-[.24em] text-white/45">{j.again ? "Welcome back" : "You're on the list"}</p>
      <p className="mt-2 text-[15px] text-white/75">Your place: <span className="font-mono text-white">#{String(j.position).padStart(3, "0")}</span></p>
      {j.handle ? (
        <p className="mt-6 text-[15px] text-white/75">Reserved for you: <span className="text-white">knotfy.com/{j.handle}</span></p>
      ) : (
        <form onSubmit={reserve} className="mt-6">
          <p className="mb-2.5 text-[13px] text-white/50">Claim your name before anyone else.</p>
          <div className={pill}>
            <span className="shrink-0 text-[15px] text-white/40">knotfy.com/</span>
            <input value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32))} placeholder="yourname" aria-label="Your name" autoComplete="off" spellCheck={false} className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-white/30" />
            <button disabled={busy || !handle} className={btn}>{busy ? "…" : "Reserve"}</button>
          </div>
          {err && <p className="mt-2.5 text-[13px] text-[#ff9c9c]">{err}</p>}
        </form>
      )}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-white/50">
        <span>Move up by inviting friends:</span>
        <button type="button" onClick={() => navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => {})} className="text-white underline decoration-white/25 underline-offset-4 hover:decoration-white">{copied ? "Copied" : "Copy link"}</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener" className="text-white underline decoration-white/25 underline-offset-4 hover:decoration-white">WhatsApp</a>
        <a href={`https://x.com/intent/post?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener" className="text-white underline decoration-white/25 underline-offset-4 hover:decoration-white">X</a>
      </div>
    </div>
  );
}

/**
 * "Coming soon": one framed screen. Light threads move behind a short, confident message; one
 * email field; a quiet countdown. After joining: your place, claim your name, invite to move up.
 */
export function LaunchPage({ at, perk }: { at: string | null; perk: string }) {
  const c = useCountdown(at);
  const [joined, setJoined] = useState<Joined | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const reloaded = useRef(false);
  useEffect(() => {
    try {
      const w = new URLSearchParams(location.search).get("w"); if (w) localStorage.setItem("kn-w-ref", w);
      const j = localStorage.getItem("kn-waitlist"); if (j) setJoined(JSON.parse(j));
    } catch {}
    fetch("/api/waitlist").then((r) => r.json()).then((x) => setTotal(x.total)).catch(() => {});
  }, []);
  useEffect(() => { if (c.done && !reloaded.current) { reloaded.current = true; setTimeout(() => location.reload(), 2500); } }, [c.done]);
  const date = at ? new Date(at) : null;

  return (
    <div className="min-h-dvh scroll-smooth bg-[#050806] p-2.5 text-white sm:p-3">
      <style>{CSS}</style>
      <div className="relative flex min-h-[calc(100dvh-20px)] flex-col overflow-hidden rounded-[22px] bg-[#070b09] shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)] sm:min-h-[calc(100dvh-24px)] sm:rounded-[28px]">
        <div className="kl-fade absolute inset-0"><Threads /></div>
        {/* legibility: soft darkness behind the words, deeper at the edges */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_40%_38%_at_50%_52%,rgba(7,11,9,.9),rgba(7,11,9,.45)_62%,transparent_100%)]" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#070b09_0%,transparent_18%,transparent_78%,#070b09_100%)]" />
        <div aria-hidden className="kl-grain pointer-events-none absolute inset-0 opacity-[.06] mix-blend-overlay" />

        <header className="relative z-10 flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
          <div className="flex items-center gap-2.5">
            <KnotfyMark size={28} />
            <span className="text-[17px] font-semibold tracking-[-0.04em]">knotfy</span>
          </div>
        </header>

        <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-16 text-center">
          <div className="kl-in inline-flex items-center gap-2.5 rounded-full bg-white/[.05] py-1.5 pl-3 pr-4 font-mono text-[11px] uppercase tracking-[.22em] text-white/70 shadow-[inset_0_0_0_1px_rgba(255,255,255,.09)] backdrop-blur-md">
            <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00c46a] opacity-70" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#00c46a]" /></span>
            {c.done ? "We're opening now" : "Something new is coming"}
          </div>

          <h1 className="mt-7 max-w-[820px] text-[44px] font-medium leading-[1.02] tracking-[-0.045em] sm:text-[68px] lg:text-[80px]">
            <Reveal text="One link for your" delay={120} />
            <br />
            <Reveal text="whole" delay={420} />
            <span className={`${serif.className} kl-word inline-block pr-1 text-[1.08em] font-normal tracking-[-0.02em] text-[#7dffbf]`} style={{ animationDelay: "500ms" }}>business.</span>
          </h1>

          <p className="kl-in mx-auto mt-6 max-w-[470px] text-[15.5px] leading-relaxed text-white/55 sm:text-[17px]" style={{ animationDelay: "700ms" }}>
            Your profile, products, every social and WhatsApp orders, in one page buyers trust. Opening soon for sellers everywhere.
          </p>

          <div className="kl-in mt-9 w-full" style={{ animationDelay: "850ms" }}>
            {joined ? <Joined j={joined} onUpdate={setJoined} /> : <JoinForm onJoined={(j) => { setJoined(j); setTotal(j.total); }} />}
          </div>

          {!joined && (
            <div className="kl-in mt-6 flex flex-col items-center gap-3" style={{ animationDelay: "1000ms" }}>
              {total !== null && total >= 25 ? (
                <p className="flex items-center gap-2.5 text-[13px] text-white/50">
                  <span className="flex -space-x-2">{["#c79a6b", "#00c46a", "#9b6cff"].map((x) => <span key={x} className="h-6 w-6 rounded-full ring-2 ring-[#070b09]" style={{ background: `radial-gradient(circle at 30% 30%, #fff8, ${x})` }} />)}</span>
                  Join {total.toLocaleString()} sellers already waiting
                </p>
              ) : <p className="max-w-[360px] text-[13px] text-white/45">{perk}</p>}
            </div>
          )}
        </main>

        <footer className="relative z-10 flex flex-col items-center gap-3 px-5 pb-5 sm:flex-row sm:justify-between sm:px-8 sm:pb-7">
          <a href="#inside" className="order-2 flex items-center gap-1.5 text-[12px] text-white/45 transition hover:text-white sm:order-1">See what&apos;s coming <span className="kl-bob inline-block">↓</span></a>
          {date && (
            <div className="order-1 font-mono text-[11.5px] uppercase tracking-[.2em] text-white/55 sm:order-2" aria-label="Time until launch">
              {c.done ? "Opening now" : <>Opens in <span className="text-white">{c.ready ? c.d : "--"}</span>d <span className="text-white">{c.ready ? c.h : "--"}</span>h <span className="text-white">{c.ready ? c.m : "--"}</span>m <span className="kl-tick inline-block text-white" key={c.s}>{c.ready ? c.s : "--"}</span>s</>}
            </div>
          )}
          <span className="order-3 hidden text-[12px] text-white/35 sm:inline">{date ? date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "For sellers everywhere"}</span>
        </footer>
      </div>
      <LaunchFeatures serifClass={serif.className} onJoinClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); setTimeout(() => (document.querySelector<HTMLInputElement>('input[type="email"], input[aria-label="Your name"]'))?.focus({ preventScroll: true }), 700); }} />
      <footer className="mx-auto flex max-w-[1100px] flex-col items-center justify-between gap-3 border-t border-white/[.07] px-5 py-8 text-[12px] text-white/35 sm:flex-row sm:px-8">
        <span className="flex items-center gap-2"><KnotfyMark size={20} /><span className="text-[14px] font-semibold tracking-[-0.04em] text-white/80">knotfy</span></span>
        <span>© {new Date().getFullYear()} Knotfy · For everyone who sells online</span>
      </footer>
    </div>
  );
}

const CSS = `
.kl-word{opacity:0;transform:translateY(.35em);filter:blur(10px);animation:kl-word 1.1s cubic-bezier(.16,1,.3,1) forwards}
@keyframes kl-word{to{opacity:1;transform:none;filter:none}}
.kl-in{opacity:0;transform:translateY(12px);filter:blur(6px);animation:kl-in 1.1s cubic-bezier(.16,1,.3,1) forwards}
@keyframes kl-in{to{opacity:1;transform:none;filter:none}}
.kl-fade{opacity:0;animation:kl-fade 2.4s ease .1s forwards}
@keyframes kl-fade{to{opacity:1}}
.kl-bob{animation:kl-bob 1.8s ease-in-out infinite}
@keyframes kl-bob{50%{transform:translateY(3px)}}
.kl-tick{animation:kl-tick .5s cubic-bezier(.16,1,.3,1)}
@keyframes kl-tick{from{opacity:.2;transform:translateY(-3px)}}
.kl-grain{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
@media (prefers-reduced-motion:reduce){.kl-word,.kl-in,.kl-fade,.kl-tick{animation:none!important;opacity:1;transform:none;filter:none}}
`;
