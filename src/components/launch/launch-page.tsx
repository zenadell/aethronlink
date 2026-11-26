"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

const G = "#00c46a";

/* ── The countdown: four glass tiles, each digit slides in when it changes ── */
function useCountdown(at: string | null) {
  const target = useMemo(() => (at ? new Date(at).getTime() : 0), [at]);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = target && now ? Math.max(0, target - now) : 0;
  return { ready: now !== null, done: !!target && now !== null && left === 0, d: Math.floor(left / 864e5), h: Math.floor(left / 36e5) % 24, m: Math.floor(left / 6e4) % 60, s: Math.floor(left / 1e3) % 60 };
}

function Digit({ v }: { v: string }) {
  return <span key={v} className="kl-digit inline-block tabular-nums">{v}</span>;
}
function Tile({ n, label }: { n: number; label: string }) {
  const s = String(n).padStart(2, "0");
  return (
    <div className="kl-glass flex min-w-0 flex-1 basis-0 max-w-[104px] flex-col items-center rounded-[20px] px-1 py-3.5 sm:rounded-[24px] sm:py-5">
      <span className="flex overflow-hidden text-[30px] font-semibold leading-none tracking-[-0.04em] text-white sm:text-[44px]"><Digit v={s[0]} /><Digit v={s[1]} /></span>
      <span className="mt-2 text-[10px] font-medium uppercase tracking-[.18em] text-white/45 sm:text-[11px]">{label}</span>
    </div>
  );
}

/* ── Sneak peek: a phone that cycles through three softly blurred glimpses ── */
function Peek() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % 3), 3600); return () => clearInterval(t); }, []);
  const screen = (k: number) => `absolute inset-0 transition-all duration-[900ms] ease-[cubic-bezier(.16,1,.3,1)] ${i === k ? "opacity-100 scale-100" : "opacity-0 scale-[1.04]"}`;
  return (
    <div className="kl-float relative mx-auto w-[230px] sm:w-[260px]">
      <div className="absolute -inset-10 rounded-full bg-[radial-gradient(circle,rgba(0,196,106,.35),transparent_65%)] blur-2xl" />
      <div className="relative rounded-[42px] bg-[#0c120f] p-[9px] shadow-[0_40px_100px_-30px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.1),inset_0_0_0_1px_rgba(255,255,255,.04)]">
        <div className="relative aspect-[9/19] overflow-hidden rounded-[34px] bg-[#f6f6f3]">
          <div className="absolute left-1/2 top-2 z-10 h-[18px] w-[74px] -translate-x-1/2 rounded-full bg-black" />
          {/* 1 · a seller's profile */}
          <div className={screen(0)}>
            <div className="h-[34%] bg-[linear-gradient(135deg,#c79a6b,#7b4a2a)]" />
            <div className="-mt-9 flex flex-col items-center px-4">
              <div className="grid h-[68px] w-[68px] place-items-center rounded-full border-[3px] border-white bg-[#06140c] text-[26px] font-semibold text-[#d9b45f] shadow-lg">A</div>
              <p className="mt-2 text-[16px] font-semibold tracking-[-0.02em] text-[#111]">Amaka Bags</p>
              <p className="text-[10.5px] text-black/45">Handmade leather bags · Lagos</p>
              <div className="mt-3 grid w-full grid-cols-3 gap-1.5">{[["551", "chats"], ["195", "sales"], ["8 mo", "on Knotfy"]].map(([a, b]) => <div key={b} className="rounded-xl bg-white py-1.5 text-center shadow-[0_0_0_1px_rgba(0,0,0,.05)]"><p className="text-[12px] font-semibold text-[#111]">{a}</p><p className="text-[8.5px] text-black/40">{b}</p></div>)}</div>
              <div className="mt-2.5 w-full space-y-1.5">{["Instagram", "TikTok", "Visit my store"].map((t) => <div key={t} className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-2 text-[10.5px] font-medium text-[#111] shadow-[0_0_0_1px_rgba(0,0,0,.05)]"><span className="h-4 w-4 rounded-md bg-black/10" />{t}</div>)}</div>
              <div className="mt-3 w-full rounded-full bg-[#00c46a] py-2.5 text-center text-[11px] font-semibold text-[#06140c]">Order on WhatsApp</div>
            </div>
          </div>
          {/* 2 · which post made the money */}
          <div className={`${screen(1)} bg-white px-4 pt-11`}>
            <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#0a9f5c]">This week</p>
            <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-[#111]">₦378,000</p>
            <p className="text-[10.5px] text-black/45">from 41 sales</p>
            <p className="mt-5 text-[11px] font-semibold text-[#111]">Which post made the money</p>
            <div className="mt-2.5 space-y-2.5">{[["Instagram bio", 92, "₦184k"], ["WhatsApp Status", 54, "₦96k"], ["TikTok", 34, "₦61k"], ["Facebook", 20, "₦37k"]].map(([t, w, v]) => <div key={t as string}><div className="flex justify-between text-[10px] text-black/60"><span>{t}</span><span className="font-semibold text-[#111]">{v}</span></div><div className="mt-1 h-2 rounded-full bg-black/[.05]"><div className="kl-bar h-2 rounded-full bg-[#00c46a]" style={{ width: `${w}%` }} /></div></div>)}</div>
          </div>
          {/* 3 · a poster */}
          <div className={`${screen(2)} bg-[#06140c] p-3 pt-10`}>
            <div className="relative h-full overflow-hidden rounded-[22px] bg-[linear-gradient(160deg,#0a3b22,#06140c_70%)] p-4">
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(217,180,95,.5),transparent_65%)]" />
              <p className="relative text-[9px] font-semibold uppercase tracking-[.2em] text-[#d9b45f]">New arrivals</p>
              <p className="relative mt-2 text-[26px] font-semibold leading-[1] tracking-[-0.03em] text-white">The Lagos Tote</p>
              <div className="relative mx-auto mt-5 h-[96px] w-[110px] rounded-[18px] bg-[linear-gradient(135deg,#c79a6b,#7b4a2a)] shadow-2xl" />
              <p className="relative mt-5 text-[22px] font-semibold text-[#d9b45f]">₦25,000</p>
              <p className="relative text-[9.5px] text-white/55">Free delivery in Lagos</p>
              <div className="relative mt-3 inline-flex rounded-full bg-[#d9b45f] px-3 py-1.5 text-[9.5px] font-semibold text-[#14100a]">knotfy.com/amakabags</div>
            </div>
          </div>
          <div className="pointer-events-none absolute inset-0 backdrop-blur-[1.2px]" />
        </div>
      </div>
      <div className="mt-4 flex justify-center gap-1.5">{[0, 1, 2].map((k) => <span key={k} className={`h-1.5 rounded-full transition-all duration-500 ${i === k ? "w-5 bg-white/80" : "w-1.5 bg-white/25"}`} />)}</div>
    </div>
  );
}

/* ── Join the waiting list ── */
type Joined = { position: number; code: string; handle: string; total: number; again?: boolean };
function JoinForm({ onJoined }: { onJoined: (j: Joined) => void }) {
  const [email, setEmail] = useState(""), [handle, setHandle] = useState("");
  const [err, setErr] = useState<{ field?: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      let ref = ""; try { ref = new URLSearchParams(location.search).get("w") || localStorage.getItem("kn-w-ref") || ""; } catch {}
      const r = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, handle, ref }) });
      const j = await r.json();
      if (!j.ok) { setErr({ field: j.field, text: j.error || "Something went wrong. Try again." }); return; }
      try { localStorage.setItem("kn-waitlist", JSON.stringify(j)); } catch {}
      onJoined(j);
    } catch { setErr({ text: "No connection. Try again." }); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="kl-glass mx-auto w-full max-w-[460px] rounded-[28px] p-2.5 text-left">
      <label className={`flex items-center rounded-[20px] bg-white/[.06] px-4 transition focus-within:bg-white/[.1] ${err?.field === "handle" ? "ring-1 ring-[#ff8f8f]/60" : ""}`}>
        <span className="shrink-0 text-[15px] text-white/45">knotfy.com/</span>
        <input value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32))} placeholder="yourname" aria-label="Reserve your name (optional)" autoComplete="off" spellCheck={false} className="h-12 min-w-0 flex-1 bg-transparent text-[16px] font-medium text-white outline-none placeholder:text-white/30" />
        <span className="shrink-0 rounded-full bg-white/[.07] px-2 py-0.5 text-[10.5px] text-white/45">reserve</span>
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Your email" autoComplete="email" className="h-12 w-full min-w-0 rounded-[20px] sm:flex-1 bg-white/[.06] px-4 text-[16px] text-white outline-none transition placeholder:text-white/35 focus:bg-white/[.1]" />
        <button disabled={busy} className="kl-cta h-12 shrink-0 rounded-[20px] px-6 text-[15px] font-semibold text-[#04120a] disabled:opacity-60">{busy ? "Joining…" : "Get early access"}</button>
      </div>
      {err && <p className="px-2 pt-2 text-[13px] text-[#ff9c9c]">{err.text}</p>}
    </form>
  );
}

function JoinedCard({ j, perk }: { j: Joined; perk: string }) {
  const [copied, setCopied] = useState(false);
  const link = `${typeof location !== "undefined" ? location.origin : "https://knotfy.com"}/?w=${j.code}`;
  const msg = `Something new for people who sell online is launching soon. Join the waiting list: ${link}`;
  return (
    <div className="kl-glass kl-rise mx-auto w-full max-w-[460px] rounded-[28px] p-6 text-center">
      <p className="text-[12px] font-semibold uppercase tracking-[.18em] text-[#00c46a]">{j.again ? "You're already on the list" : "You're in"}</p>
      <p className="mt-2 text-[52px] font-semibold leading-none tracking-[-0.05em] text-white">#{j.position}</p>
      <p className="mt-2 text-[14px] text-white/60">{j.handle ? <>Your name <b className="font-semibold text-white">knotfy.com/{j.handle}</b> is reserved for you. We&apos;ll email you the moment Knotfy opens.</> : <>We&apos;ll email you the moment Knotfy opens. {perk}</>}</p>
      <div className="mt-5 rounded-[20px] bg-white/[.05] p-3 text-left">
        <p className="px-1 text-[12.5px] font-medium text-white/75">Move up the list: every friend who joins with your link moves you up.</p>
        <div className="mt-2 flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-xl bg-black/30 px-3 py-2.5 text-[13px] text-white/85">{link.replace(/^https?:\/\//, "")}</code>
          <button type="button" onClick={() => { navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {}); }} className="h-10 shrink-0 rounded-xl bg-white/10 px-3.5 text-[13px] font-medium text-white">{copied ? "Copied" : "Copy"}</button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener" className="grid h-10 place-items-center rounded-xl bg-[#00c46a] text-[13px] font-semibold text-[#04120a]">WhatsApp</a>
          <a href={`https://x.com/intent/post?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener" className="grid h-10 place-items-center rounded-xl bg-white/10 text-[13px] font-medium text-white">Post on X</a>
        </div>
      </div>
    </div>
  );
}

/**
 * The "coming soon" page: aurora light, the logo drawing itself, a live countdown, a phone with
 * blurred glimpses, and the waiting list (reserve your name, move up by inviting friends).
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
  // The moment the countdown ends, open the site.
  useEffect(() => { if (c.done && !reloaded.current) { reloaded.current = true; setTimeout(() => location.reload(), 2500); } }, [c.done]);
  const when = at ? new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : null;

  return (
    <div className="kl-root relative min-h-dvh overflow-hidden bg-[#030906] text-white">
      <style>{CSS}</style>
      {/* light */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="kl-blob kl-b1" /><div className="kl-blob kl-b2" /><div className="kl-blob kl-b3" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_at_50%_30%,black,transparent_70%)]" />
        <div className="kl-grain absolute inset-0 opacity-[.07]" />
      </div>

      <header className="relative z-10 mx-auto flex max-w-[1180px] items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <div className="flex items-center gap-2.5">
          <svg width="30" height="30" viewBox="0 0 200 200" aria-hidden><circle cx="100" cy="100" r="100" fill={G} /><g transform="translate(43 43) scale(0.57)" fill="none" stroke="#06140c" strokeWidth="26"><rect className="kl-draw" x="28" y="28" width="98" height="98" rx="22" pathLength={1} /><rect className="kl-draw kl-draw2" x="74" y="74" width="98" height="98" rx="22" pathLength={1} /></g></svg>
          <span className="text-[21px] font-semibold tracking-[-0.04em]">knotfy</span>
        </div>
        <Link href="/login" className="rounded-full px-3.5 py-2 text-[13px] font-medium text-white/60 transition hover:bg-white/[.06] hover:text-white">Sign in</Link>
      </header>

      <main className="relative z-10 mx-auto grid max-w-[1180px] grid-cols-1 items-center gap-14 px-5 pb-16 pt-10 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] lg:gap-10 lg:pt-16">
        <section className="min-w-0 text-center lg:text-left">
          <div className="kl-rise inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3.5 py-1.5 text-[12.5px] text-white/75 backdrop-blur">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00c46a] opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[#00c46a]" /></span>
            {c.done ? "We're live. Opening now…" : when ? `Launching ${when}` : "Launching soon"}
          </div>
          <h1 className="kl-rise kl-d1 mt-6 text-[46px] font-semibold leading-[.98] tracking-[-0.055em] sm:text-[72px] lg:text-[84px]">
            Your whole business.<br /><span className="kl-shine">One link.</span>
          </h1>
          <p className="kl-rise kl-d2 mx-auto mt-6 max-w-[520px] text-[16.5px] leading-relaxed text-white/60 sm:text-[18px] lg:mx-0">
            Your profile, products, every social and WhatsApp orders, in one page buyers trust. And finally knowing which post made the money.
          </p>

          {at && (
            <div className="kl-rise kl-d3 mt-9 flex justify-center gap-2 sm:gap-3.5 lg:justify-start" aria-label="Time until launch">
              <Tile n={c.ready ? c.d : 0} label="Days" /><Tile n={c.ready ? c.h : 0} label="Hours" /><Tile n={c.ready ? c.m : 0} label="Minutes" /><Tile n={c.ready ? c.s : 0} label="Seconds" />
            </div>
          )}

          <div className="kl-rise kl-d4 mt-9 lg:max-w-[460px]">
            {joined ? <JoinedCard j={joined} perk={perk} /> : <JoinForm onJoined={(j) => { setJoined(j); setTotal(j.total); }} />}
            {!joined && <p className="mt-3 text-center text-[12.5px] text-white/45 lg:text-left">{perk}</p>}
            {total !== null && total >= 25 && <p className="mt-4 flex items-center justify-center gap-2 text-[13px] text-white/55 lg:justify-start"><span className="flex -space-x-1.5">{["#00c46a", "#d9b45f", "#9b6cff"].map((x) => <span key={x} className="h-5 w-5 rounded-full border-2 border-[#030906]" style={{ background: x }} />)}</span>{total.toLocaleString()} people are waiting</p>}
          </div>
        </section>

        <section className="kl-rise kl-d3 relative min-w-0">
          <Peek />
          <p className="mt-2 text-center text-[11.5px] uppercase tracking-[.2em] text-white/30">A sneak peek</p>
        </section>
      </main>

      <footer className="relative z-10 mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-5 pb-8 text-[12px] text-white/35 sm:px-8">
        <span>© {new Date().getFullYear()} Knotfy</span>
        <span>For everyone who sells on WhatsApp, Instagram and TikTok.</span>
      </footer>
    </div>
  );
}

const CSS = `
.kl-glass{background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.025));box-shadow:inset 0 0 0 1px rgba(255,255,255,.09),0 20px 60px -30px rgba(0,0,0,.8);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.kl-blob{position:absolute;border-radius:9999px;filter:blur(80px);opacity:.55;will-change:transform}
.kl-b1{width:720px;height:720px;left:-200px;top:-260px;background:radial-gradient(circle,#00c46a 0%,rgba(0,196,106,0) 65%);animation:kl-f1 22s ease-in-out infinite}
.kl-b2{width:620px;height:620px;right:-180px;top:10%;background:radial-gradient(circle,#0a7a4a 0%,rgba(10,122,74,0) 65%);animation:kl-f2 26s ease-in-out infinite}
.kl-b3{width:560px;height:560px;left:30%;bottom:-320px;background:radial-gradient(circle,#1f6b8f 0%,rgba(31,107,143,0) 65%);opacity:.35;animation:kl-f3 30s ease-in-out infinite}
@keyframes kl-f1{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(120px,80px) scale(1.12)}}
@keyframes kl-f2{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-100px,120px) scale(.92)}}
@keyframes kl-f3{0%,100%{transform:translate(0,0)}50%{transform:translate(-140px,-60px)}}
.kl-grain{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.kl-shine{background:linear-gradient(100deg,#00c46a 0%,#7dffc0 30%,#00c46a 55%,#0a9f5c 100%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:kl-shine 6s ease-in-out infinite}
@keyframes kl-shine{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
.kl-cta{background:linear-gradient(180deg,#2ee08a,#00c46a);box-shadow:0 10px 30px -10px rgba(0,196,106,.8),inset 0 1px 0 rgba(255,255,255,.4);transition:transform .2s,box-shadow .2s}
.kl-cta:hover{transform:translateY(-1px);box-shadow:0 16px 40px -12px rgba(0,196,106,.9),inset 0 1px 0 rgba(255,255,255,.4)}
.kl-rise{animation:kl-rise .9s cubic-bezier(.16,1,.3,1) both}
.kl-d1{animation-delay:.08s}.kl-d2{animation-delay:.18s}.kl-d3{animation-delay:.28s}.kl-d4{animation-delay:.38s}
@keyframes kl-rise{from{opacity:0;transform:translateY(22px);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
.kl-digit{animation:kl-digit .45s cubic-bezier(.16,1,.3,1)}
@keyframes kl-digit{from{transform:translateY(-60%);opacity:0;filter:blur(3px)}to{transform:none;opacity:1;filter:none}}
.kl-float{animation:kl-float 7s ease-in-out infinite}
@keyframes kl-float{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-14px) rotate(1deg)}}
.kl-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:kl-draw 1.4s cubic-bezier(.65,0,.35,1) .2s forwards}
.kl-draw2{animation-delay:.6s}
@keyframes kl-draw{to{stroke-dashoffset:0}}
.kl-bar{animation:kl-bar 1.2s cubic-bezier(.16,1,.3,1) both}
@keyframes kl-bar{from{width:0}}
@media (prefers-reduced-motion:reduce){.kl-blob,.kl-shine,.kl-float,.kl-rise,.kl-digit,.kl-bar{animation:none!important}.kl-draw{stroke-dashoffset:0;animation:none}}
`;
