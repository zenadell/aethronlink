"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Instrument_Serif } from "next/font/google";
import { LaunchFeatures } from "./launch-features";
import { Threads } from "./threads";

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
const MIN_SUBMIT_MS = 1000;

function waitForSavingToFinish(startedAt: number) {
  const remaining = MIN_SUBMIT_MS - (performance.now() - startedAt);
  return remaining > 0 ? new Promise((resolve) => setTimeout(resolve, remaining)) : Promise.resolve();
}

function SavingLabel({ children }: { children: string }) {
  return <span className="inline-flex items-center gap-2"><svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden><circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.5" strokeOpacity=".25" /><path d="M20 12a8 8 0 0 0-8-8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>{children}</span>;
}

function JoinForm({ onJoined }: { onJoined: (j: Joined) => void }) {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null); setBusy(true);
    const startedAt = performance.now();
    try {
      let ref = ""; try { ref = new URLSearchParams(location.search).get("w") || localStorage.getItem("kn-w-ref") || ""; } catch {}
      const r = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, ref }) });
      const j = await r.json();
      if (!j.ok) { setErr(j.error || "Something went wrong. Try again."); return; }
      await waitForSavingToFinish(startedAt);
      try { localStorage.setItem("kn-waitlist", JSON.stringify(j)); } catch {}
      onJoined(j);
    } catch { setErr("No connection. Try again."); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-[420px]">
      <div className={pill}>
        <input type="email" required disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" aria-label="Your email address" autoComplete="email" className="h-11 w-0 min-w-0 flex-1 truncate bg-transparent text-[15px] text-white outline-none placeholder:text-white/40 disabled:opacity-60" />
        <button disabled={busy} className={btn}>{busy ? <SavingLabel>Joining</SavingLabel> : "Join waitlist"}</button>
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
    const startedAt = performance.now();
    try {
      const r = await fetch("/api/waitlist/handle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: j.code, handle }) });
      const x = await r.json();
      if (!x.ok) { setErr(x.error); return; }
      await waitForSavingToFinish(startedAt);
      const n = { ...j, handle: x.handle }; try { localStorage.setItem("kn-waitlist", JSON.stringify(n)); } catch {}
      onUpdate(n);
    } catch { setErr("No connection. Try again."); } finally { setBusy(false); }
  };
  return (
    <div className="kl-in mx-auto w-full max-w-[420px]">
      {j.handle ? (
        <p className="text-[15px] text-white/75">Reserved for you: <span className="break-all text-white">knotfy.com/{j.handle}</span></p>
      ) : (
        <form onSubmit={reserve}>
          <p className="mb-2.5 text-[13px] text-white/50">This reserves your Knotfy name before anyone else can take it.</p>
          <div className={pill}>
            <span className="shrink-0 text-[15px] text-white/40">knotfy.com/</span>
            <input autoFocus disabled={busy} value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32))} placeholder="yourbrand" aria-label="Your brand name" autoComplete="off" spellCheck={false} className="h-11 w-0 min-w-0 flex-1 truncate bg-transparent text-[15px] text-white outline-none placeholder:text-white/30 disabled:opacity-60" />
            <button disabled={busy || !handle} className={btn}>{busy ? <SavingLabel>Saving</SavingLabel> : "Reserve now"}</button>
          </div>
          {err && <p className="mt-2.5 text-[13px] text-[#ff9c9c]">{err}</p>}
        </form>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-white/50 sm:mt-7">
        <span>Move up by inviting friends:</span>
        <button type="button" onClick={() => navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => {})} className="text-white underline decoration-white/25 underline-offset-4 hover:decoration-white">{copied ? "Copied" : "Copy link"}</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener" className="text-white underline decoration-white/25 underline-offset-4 hover:decoration-white">WhatsApp</a>
        <a href={`https://x.com/intent/post?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener" className="text-white underline decoration-white/25 underline-offset-4 hover:decoration-white">X</a>
      </div>
    </div>
  );
}

function WaitlistConfirmation({ j, onReserve }: { j: Joined; onReserve: () => void }) {
  return (
    <div className="kl-in mx-auto w-full max-w-[420px]">
      <p className="font-mono text-[11px] uppercase tracking-[.24em] text-white/45">{j.again ? "Welcome back" : "You're on the list"}</p>
      {j.handle ? (
        <p className="mt-2 text-[15px] text-white/75">Your name <span className="break-all text-white">knotfy.com/{j.handle}</span> is reserved.</p>
      ) : (
        <>
          <p className="mt-2 text-[15px] text-white/60">Choose the Knotfy name you want before someone else takes it.</p>
          <button type="button" onClick={onReserve} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-[#050806] transition hover:bg-white/90 active:scale-[.98]">Reserve your name <span aria-hidden>→</span></button>
        </>
      )}
    </div>
  );
}

/* ── The menu: floats at the top and stays there while you scroll, turning into a compact pill ── */
function StickyNav({ countdown, joined, onJoin }: { countdown: string | null; joined: Joined | null; onJoin: () => void }) {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const on = () => setSmall(window.scrollY > 40);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const ease = "duration-500 ease-[cubic-bezier(.16,1,.3,1)]";
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6 sm:pt-5">
      <div className={`mx-auto flex items-center justify-between rounded-full transition-all ${ease} ${small ? "h-[52px] max-w-[620px] bg-[#0d1511]/75 pl-3 pr-1.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.1),0_18px_50px_-18px_rgba(0,0,0,.85)] backdrop-blur-xl" : "h-[56px] max-w-[1180px] bg-transparent pl-2 pr-1.5"}`}>
        <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="flex items-center gap-2.5">
          <KnotfyMark size={28} />
          <span className="text-[17px] font-semibold tracking-[-0.04em]">knotfy</span>
        </a>
        <nav className="hidden items-center gap-1 text-[13.5px] sm:flex">
          <a href="#inside" className="rounded-full px-3.5 py-2 text-white/65 transition hover:bg-white/[.06] hover:text-white">What&apos;s inside</a>
          {countdown && <span className="rounded-full px-3 py-2 font-mono text-[11.5px] uppercase tracking-[.16em] text-white/45">{countdown}</span>}
        </nav>
        <button type="button" onClick={onJoin} className="h-10 rounded-full bg-white px-4 text-[13.5px] font-medium text-[#050806] transition hover:bg-white/90 active:scale-[.98]">{joined ? (joined.handle ? "Name reserved" : "Reserve your name") : "Join waitlist"}</button>
      </div>
    </header>
  );
}

/* ── The join card: opens over the page from the bottom section, no scrolling away ── */
function JoinModal({ open, onClose, serifClass, joined, onJoined, onUpdate }: { open: boolean; onClose: () => void; serifClass: string; joined: Joined | null; onJoined: (j: Joined) => void; onUpdate: (j: Joined) => void }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    const t = setTimeout(() => document.querySelector<HTMLInputElement>('[data-join-modal] input')?.focus({ preventScroll: true }), 350);
    return () => { window.removeEventListener("keydown", esc); clearTimeout(t); };
  }, [open, onClose]);
  return (
    <div data-join-modal className={`fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 ${open ? "visible" : "invisible"}`} role="dialog" aria-modal="true" aria-label="Join the waitlist">
      <button type="button" aria-label="Close" onClick={onClose} className={`absolute inset-0 bg-[#020403]/75 backdrop-blur-md transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`} />
      <div className={`relative w-full max-w-[400px] overflow-hidden rounded-[26px] bg-[#0b120e] shadow-[inset_0_0_0_1px_rgba(255,255,255,.1),0_60px_140px_-40px_rgba(0,0,0,.9),0_0_120px_-40px_rgba(0,196,106,.5)] transition-all duration-[600ms] ease-[cubic-bezier(.16,1,.3,1)] sm:max-w-[460px] sm:rounded-[30px] ${open ? "translate-y-0 scale-100 opacity-100" : "translate-y-6 scale-[.97] opacity-0"}`}>
        <div className="relative h-[124px] overflow-hidden sm:h-[150px]">
          {open && <Threads />}
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,#0b120e)]" />
          <div className="absolute inset-x-0 bottom-2 flex justify-center sm:bottom-3"><KnotfyMark size={42} /></div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3.5 top-3.5 grid h-9 w-9 place-items-center rounded-full bg-black/40 text-white/80 ring-1 ring-white/15 backdrop-blur-md transition hover:text-white">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="px-5 pb-6 pt-2 text-center sm:px-8 sm:pb-8 sm:pt-3">
          {joined ? (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[.24em] text-white/45">Early access</p>
              <h3 className="mt-3 text-[30px] font-medium leading-[1.05] tracking-[-0.04em] text-white sm:text-[34px]">Reserve your <span className={`${serifClass} font-normal tracking-[-0.02em] text-[#7dffbf]`}>name</span></h3>
              <p className="mx-auto mt-2.5 max-w-[340px] text-[14px] leading-relaxed text-white/60 sm:mt-3 sm:text-[14.5px]">Make sure your brand has the Knotfy name you want when we open.</p>
              <div className="mt-5 sm:mt-6"><Joined j={joined} onUpdate={onUpdate} /></div>
            </>
          ) : (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[.24em] text-white/45">Early access</p>
              <h3 className="mt-3 text-[30px] font-medium leading-[1.05] tracking-[-0.04em] text-white sm:text-[34px]">Join the <span className={`${serifClass} font-normal tracking-[-0.02em] text-[#7dffbf]`}>waitlist</span></h3>
              <p className="mx-auto mt-2.5 max-w-[340px] text-[14px] leading-relaxed text-white/60 sm:mt-3 sm:text-[14.5px]">Get in before everyone else, claim your name and hear the moment Knotfy opens.</p>
              <div className="mt-5 sm:mt-6"><JoinForm onJoined={onJoined} /></div>
              <p className="mt-4 text-[12px] text-white/35">No spam. Just one email when the doors open.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * "Coming soon": one framed screen. Light threads move behind a short, confident message; one
 * email field; a quiet countdown. After joining: reserve a name, then invite friends to join.
 */
export function LaunchPage({ at, perk }: { at: string | null; perk: string }) {
  const c = useCountdown(at);
  const [joined, setJoined] = useState<Joined | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [modal, setModal] = useState(false);
  const reloaded = useRef(false);
  const reserveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    try {
      const w = new URLSearchParams(location.search).get("w"); if (w) localStorage.setItem("kn-w-ref", w);
      const j = localStorage.getItem("kn-waitlist"); if (j) setJoined(JSON.parse(j));
      // Coming back from the email ("Reserve my name"): load their waitlist record on any device.
      const me = new URLSearchParams(location.search).get("me");
      if (me) fetch(`/api/waitlist/me?code=${encodeURIComponent(me)}`).then((r) => r.json()).then((x) => { if (x.ok) { setJoined(x); try { localStorage.setItem("kn-waitlist", JSON.stringify(x)); } catch {} } }).catch(() => {});
    } catch {}
    fetch("/api/waitlist").then((r) => r.json()).then((x) => setTotal(x.total)).catch(() => {});
    fetch("/api/launch/tick", { method: "POST" }).catch(() => {});
  }, []);
  useEffect(() => { if (c.done && !reloaded.current) { reloaded.current = true; fetch("/api/launch/tick", { method: "POST" }).catch(() => {}); setTimeout(() => location.reload(), 2500); } }, [c.done]);
  useEffect(() => () => { if (reserveTimer.current) clearTimeout(reserveTimer.current); }, []);
  const date = at ? new Date(at) : null;
  const onWaitlistJoined = (j: Joined) => {
    setJoined(j);
    setTotal(j.total);
    if (j.handle) return;
    if (reserveTimer.current) clearTimeout(reserveTimer.current);
    reserveTimer.current = setTimeout(() => setModal(true), 2500); // a beat to read "on the list" first
  };

  return (
    <div id="top" className="min-h-dvh scroll-smooth bg-[#050806] p-2.5 text-white sm:p-3">
      <style>{CSS}</style>
      <StickyNav countdown={date && c.ready && !c.done ? `${Number(c.d)}d ${c.h}h ${c.m}m` : null} joined={joined} onJoin={() => setModal(true)} />
      <div className="relative flex min-h-[calc(100dvh-20px)] flex-col overflow-hidden rounded-[22px] bg-[#070b09] shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)] sm:min-h-[calc(100dvh-24px)] sm:rounded-[28px]">
        <div className="kl-fade absolute inset-0"><Threads /></div>
        {/* legibility: soft darkness behind the words, deeper at the edges */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_40%_38%_at_50%_52%,rgba(7,11,9,.9),rgba(7,11,9,.45)_62%,transparent_100%)]" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#070b09_0%,transparent_18%,transparent_78%,#070b09_100%)]" />
        <div aria-hidden className="kl-grain pointer-events-none absolute inset-0 opacity-[.06] mix-blend-overlay" />

        <div aria-hidden className="h-[76px] sm:h-[88px]" />

        <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-16 text-center">
          <div className="kl-in inline-flex items-center gap-2 rounded-full bg-white/[.06] py-1.5 pl-2 pr-3.5 text-[12.5px] text-white/75 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] backdrop-blur-md">
            <span className="grid h-5 place-items-center rounded-full bg-[#00c46a] px-2 text-[10.5px] font-semibold text-[#04120a]">Soon</span>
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

          {date && !c.done && (
            <div className="kl-in mt-10 flex items-start justify-center gap-3 sm:gap-6" style={{ animationDelay: "800ms" }} aria-label="Time until launch">
              {([[c.d, "Days"], [c.h, "Hours"], [c.m, "Minutes"], [c.s, "Seconds"]] as const).map(([v, l], i) => (
                <div key={l} className="flex items-start gap-3 sm:gap-6">
                  {i > 0 && <span className="pt-1 text-[34px] font-extralight leading-none text-white/20 sm:pt-2 sm:text-[52px]">:</span>}
                  <div className="flex w-[58px] flex-col items-center sm:w-[92px]">
                    <span key={l === "Seconds" ? v : undefined} className={`text-[40px] font-light leading-none tracking-[-0.04em] text-white tabular-nums sm:text-[64px] ${l === "Seconds" ? "kl-tick" : ""}`}>{c.ready ? v : "00"}</span>
                    <span className="mt-2.5 font-mono text-[10px] uppercase tracking-[.22em] text-white/40 sm:text-[11px]">{l}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="kl-in mt-10 w-full" style={{ animationDelay: "850ms" }}>
            {joined ? <WaitlistConfirmation j={joined} onReserve={() => setModal(true)} /> : <JoinForm onJoined={onWaitlistJoined} />}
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
          {date && <span className="order-1 font-mono text-[11px] uppercase tracking-[.2em] text-white/50 sm:order-2">{c.done ? "Opening now" : `Opens ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" })} · ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })} WAT`}</span>}
          <span className="order-3 hidden text-[12px] text-white/35 sm:inline">For sellers everywhere</span>
        </footer>
      </div>
      <LaunchFeatures serifClass={serif.className} onJoinClick={() => setModal(true)} countdown={date && c.ready && !c.done ? `${Number(c.d)}d ${Number(c.h)}h ${Number(c.m)}m` : null} joined={!!joined} nameReserved={!!joined?.handle} total={total} />

      {/* The giant wordmark that closes the page */}
      <footer className="relative mx-auto mt-10 max-w-[1240px] overflow-hidden px-5 sm:px-8">
        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/[.08] py-7 text-[12.5px] text-white/45 sm:flex-row">
          <span className="flex items-center gap-2"><KnotfyMark size={20} /><span className="text-[14px] font-semibold tracking-[-0.04em] text-white/85">knotfy</span></span>
          <span>One link for your whole business</span>
          <span>© {new Date().getFullYear()} Knotfy</span>
        </div>
        <div aria-hidden className="kl-wordmark pointer-events-none select-none text-center font-semibold leading-[.78] tracking-[-0.075em]">knotfy</div>
      </footer>

      <JoinModal open={modal} onClose={() => setModal(false)} serifClass={serif.className} joined={joined} onJoined={onWaitlistJoined} onUpdate={setJoined} />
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
.kl-wordmark{font-size:clamp(110px,27vw,400px);background:linear-gradient(180deg,rgba(255,255,255,.16) 0%,rgba(0,196,106,.10) 55%,rgba(0,196,106,0) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;margin-bottom:-.12em}
.kl-tick{animation:kl-tick .5s cubic-bezier(.16,1,.3,1)}
@keyframes kl-tick{from{opacity:.2;transform:translateY(-3px)}}
.kl-grain{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
@media (prefers-reduced-motion:reduce){.kl-word,.kl-in,.kl-fade,.kl-tick{animation:none!important;opacity:1;transform:none;filter:none}}
`;
