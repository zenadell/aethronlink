"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updatePhotoDetails } from "../actions";
import type { FilmPlan } from "@/lib/film-plan";
import { makeFilm, makePlan, makeWorkerKey } from "./actions";

const field = "w-full rounded-[14px] bg-black/[.04] px-4 py-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-[#0a9f5c]/40 sm:text-[15px]";

type Product = { id: string; name: string; price: string | null };
type Choice = { id: string; name: string; about: string };

const IDEAS = ["Show off my new arrivals", "Make my best item the star", "Wish my customers a merry Christmas with these as gifts", "Announce my sale: "];
const pill = "rounded-full px-3.5 py-2 text-[13.5px] font-medium transition";

/** A photo without a name or price can't be in a film: the seller adds both right here, without leaving the page. */
function AddDetails({ p, onDone, onClose }: { p: Product; onDone: (id: string) => void; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(p.name), [price, setPrice] = useState((p.price ?? "").replace(/[^\d.]/g, ""));
  const [busy, start] = useTransition(), [error, setError] = useState("");
  const save = () => start(async () => {
    if (!name.trim() || !price.trim()) return setError("Add a name and a price.");
    const fd = new FormData(); fd.set("id", p.id); fd.set("name", name); fd.set("price", price);
    const r = await updatePhotoDetails({}, fd);
    if (r?.error) return setError(r.error);
    router.refresh(); onDone(p.id);
  });
  const enter = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); save(); } };
  return (
    <div className="mt-3 rounded-[18px] bg-[#f3f8f5] p-3.5">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/photo/${p.id}`} alt="" className="h-14 w-14 shrink-0 rounded-[12px] object-cover" />
        <p className="min-w-0 flex-1 text-[14px] font-medium">What is this, and how much is it?</p>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-[18px] text-muted">×</button>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_150px]">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={enter} maxLength={80} aria-label="Product name" placeholder="Name, e.g. Red handbag" className={`${field} bg-white`} />
        <input value={price} onChange={(e) => setPrice(e.target.value)} onKeyDown={enter} inputMode="decimal" aria-label="Price" placeholder="Price, e.g. 25000" className={`${field} bg-white`} />
      </div>
      {error && <p role="alert" className="mt-2 text-[13px] font-medium text-[#c2410c]">{error}</p>}
      <button type="button" onClick={save} disabled={busy} className="mt-3 h-11 w-full rounded-full bg-[#0a9f5c] text-[14.5px] font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : "Save and use in my film"}</button>
      <p className="mt-2 text-center text-[12.5px] text-muted">This also shows on your page.</p>
    </div>
  );
}

function Line({ label, value, max, onChange }: { label: string; value: string; max: number; onChange: (v: string) => void }) {
  return <label className="block"><span className="text-[12.5px] text-muted">{label}</span><input value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} className={`${field} mt-1 py-2.5`} /></label>;
}

export function FilmForm({ linkId, products, facts: pageFacts, formats, voices, mine }: { linkId: string; products: Product[]; facts: string[]; formats: Choice[]; voices: [string, string][]; mine: boolean }) {
  const [r, setR] = useState<{ ok?: string; error?: string }>({}), [pending, startMake] = useTransition();
  const ready = (p: Product) => !!(p.name && p.price);
  const [picked, setPicked] = useState<string[]>(() => products.filter(ready).slice(0, 3).map((p) => p.id));
  const [editing, setEditing] = useState<string | null>(null);
  const [mode, setMode] = useState<"describe" | "choose">("describe");
  const [ask, setAsk] = useState(""), [style, setStyle] = useState(formats[0].id), [voice, setVoice] = useState(voices[0][0]);
  const [plan, setPlan] = useState<FilmPlan | null>(null), [note, setNote] = useState(""), [error, setError] = useState("");
  const [planning, startPlan] = useTransition();
  const planBox = useRef<HTMLFormElement>(null);

  const toggle = (p: Product) => {
    if (!ready(p)) { if (mine) setEditing(p.id); return; }
    setPlan(null); setPicked((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : s.length >= 4 ? s : [...s, p.id]));
  };
  const missing = products.filter((p) => !ready(p)), edit = products.find((p) => p.id === editing);
  const short = 2 - picked.length;
  const makeThePlan = () => startPlan(async () => {
    setError(""); setNote(""); setR({});
    const a = await makePlan({ linkId, photos: picked, ask: mode === "describe" ? ask : "", style: mode === "choose" ? style : "", facts: pageFacts });
    if (a.error || !a.plan) return setError(a.error ?? "That didn't work. Try again.");
    setPlan(a.plan); setNote(a.note ?? "");
    setTimeout(() => planBox.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  });
  const set = (patch: Partial<FilmPlan>) => setPlan((p) => p && { ...p, ...patch });
  const byId = new Map(products.map((p) => [p.id, p]));
  // why the button can't be pressed yet, said in words on the button itself
  const wait = short > 0 ? (short === 2 ? "Pick 2 products first" : "Pick 1 more product") : mode === "describe" && ask.trim().length < 4 ? "Tell us what you want first" : "";

  return (
    <div className="space-y-5">
      <div className="space-y-6 rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        <div>
          <div className="flex items-baseline justify-between"><p className="text-[16px] font-semibold">1. Your products</p><span className="text-[13px] text-muted">{picked.length} of 4 picked</span></div>
          <p className="mt-0.5 text-[13.5px] text-muted">{short > 0 && missing.length ? (mine ? "Tap a photo to add its name and price. You need at least 2." : "This shop's photos need names and prices first. Only the seller can add them.") : "Pick 2 to 4. Their names and prices show in the film exactly as on your page."}</p>
          <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {products.map((p) => {
              const ok = ready(p), on = ok && picked.includes(p.id);
              return (
                <button type="button" key={p.id} disabled={!ok && !mine} onClick={() => toggle(p)} aria-pressed={on}
                  className={`relative overflow-hidden rounded-[16px] text-left transition ${on ? "ring-2 ring-[#0a9f5c]" : editing === p.id ? "ring-2 ring-[#0b1a12]" : "ring-1 ring-black/[.07]"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photo/${p.id}`} alt="" className="aspect-square w-full object-cover" />
                  <span className="block truncate px-2 pt-1.5 text-[12.5px] font-medium">{p.name || "No name yet"}</span>
                  {ok ? <span className="block truncate px-2 pb-2 text-[12px] text-muted">{p.price}</span>
                    : <span className={`block truncate px-2 pb-2 text-[12px] font-semibold ${mine ? "text-[#0a7f4a]" : "text-muted"}`}>{mine ? (p.name ? "+ Add price" : "+ Name, price") : "Not ready"}</span>}
                  {on && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-[#0a9f5c] text-[12px] font-bold text-white">✓</span>}
                </button>
              );
            })}
          </div>
          {edit && <AddDetails key={edit.id} p={edit} onClose={() => setEditing(null)} onDone={(id) => { setEditing(null); setPlan(null); setPicked((s) => (s.includes(id) || s.length >= 4 ? s : [...s, id])); }} />}
        </div>

        <div>
          <p className="text-[16px] font-semibold">2. Your film</p>
          <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-full bg-black/[.05] p-1">
            {([["describe", "Describe it"], ["choose", "Pick a style"]] as const).map(([m, l]) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setPlan(null); }} className={`h-10 rounded-full text-[14px] font-semibold ${mode === m ? "bg-white shadow-[0_1px_4px_rgba(17,24,20,.12)]" : "text-muted"}`}>{l}</button>
            ))}
          </div>
          {mode === "describe" ? (
            <div className="mt-3">
              <textarea value={ask} onChange={(e) => { setAsk(e.target.value); setPlan(null); }} rows={4} maxLength={600} aria-label="What you want the film to say"
                placeholder="Say it in your own words. For example: My new Christmas bags just arrived. Make it feel rich. Free delivery in Lagos till Friday." className={`${field} resize-none leading-relaxed`} />
              <div className="mt-2 flex flex-wrap gap-2">{IDEAS.map((x) => <button key={x} type="button" onClick={() => { setAsk(x); setPlan(null); }} className={`${pill} bg-black/[.05] text-left`}>{x.replace(/: $/, "")}</button>)}</div>
            </div>
          ) : (
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {formats.map((f) => (
                <label key={f.id} className="flex cursor-pointer gap-3 rounded-[16px] bg-black/[.03] p-3.5 has-[:checked]:bg-[#e3f8ec] has-[:checked]:ring-2 has-[:checked]:ring-[#0a9f5c]">
                  <input type="radio" name="style" value={f.id} checked={style === f.id} onChange={() => { setStyle(f.id); setPlan(null); }} className="mt-1 accent-[#0a9f5c]" />
                  <span><span className="block text-[14.5px] font-semibold">{f.name}</span><span className="block text-[13px] text-muted">{f.about}</span></span>
                </label>
              ))}
            </div>
          )}
        </div>

        {error && <p role="alert" className="text-[13.5px] font-medium text-[#c2410c]">{error}</p>}
        <button type="button" onClick={makeThePlan} disabled={planning || !!wait}
          className={`h-12 w-full rounded-full text-[15px] font-semibold transition ${wait ? "bg-black/[.07] text-muted" : plan ? "bg-black/[.06]" : "bg-[#0b1a12] text-white"} disabled:cursor-default`}>
          {planning ? "Planning your film…" : wait || (plan ? "Plan it again" : "Plan my film")}
        </button>
        {!plan && <p className="-mt-3 text-center text-[12.5px] text-muted">You see the plan first. Nothing is made until you say so.</p>}
      </div>

      {r.ok && !plan && <p className="rounded-[16px] bg-[#e3f8ec] p-3.5 text-[13.5px] font-medium text-[#0a6b3f]">{r.ok}</p>}
      {plan && (
        <form ref={planBox} action={(fd) => startMake(async () => { const a = await makeFilm({}, fd); setR(a); if (a.ok) setPlan(null); })} className="scroll-mt-24 space-y-5 rounded-[24px] bg-white p-5 shadow-[0_0_0_2px_#0a9f5c]">
          <input type="hidden" name="linkId" value={linkId} /><input type="hidden" name="ask" value={mode === "describe" ? ask : ""} /><input type="hidden" name="plan" value={JSON.stringify(plan)} />
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[.14em] text-[#0a7f4a]">Your plan</p>
            <p className="mt-1 text-[16px] font-medium leading-snug">{plan.idea}</p>
            <p className="mt-1 text-[13.5px] text-muted">{formats.find((f) => f.id === plan.style)?.about}</p>
            {note && <p className="mt-2 rounded-[12px] bg-[#fff6dd] px-3 py-2 text-[13px] text-[#8a5a00]">{note}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-[12.5px] text-muted">Style</span><select value={plan.style} onChange={(e) => set({ style: e.target.value as FilmPlan["style"] })} className={`${field} mt-1 py-2.5`}>{formats.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
            <label className="block"><span className="text-[12.5px] text-muted">The star product</span><select value={plan.lead} onChange={(e) => set({ lead: e.target.value })} className={`${field} mt-1 py-2.5`}>{plan.products.map((id) => <option key={id} value={id}>{byId.get(id)?.name}</option>)}</select></label>
          </div>
          <div className="space-y-2.5">
            <p className="text-[14.5px] font-semibold">Words on the screen</p>
            {plan.style === "search"
              ? <Line label="What the buyer types" value={plan.query} max={34} onChange={(v) => set({ query: v })} />
              : <div className="grid gap-2.5 sm:grid-cols-2"><Line label="Opening, first line" value={plan.line1} max={26} onChange={(v) => set({ line1: v })} /><Line label="Opening, big line" value={plan.line2} max={20} onChange={(v) => set({ line2: v })} /></div>}
            {(plan.style === "depth" || plan.style === "reel") && <Line label="Later in the film" value={plan.trust} max={22} onChange={(v) => set({ trust: v })} />}
          </div>
          {(plan.style === "depth" || plan.style === "orb") && (
            <div>
              <p className="text-[14.5px] font-semibold">Why buyers can trust you</p>
              <p className="text-[13px] text-muted">Short and true. Leave a box empty if you have nothing for it.</p>
              <div className="mt-2 space-y-2">{[0, 1, 2].map((n) => <input key={n} aria-label={`Fact ${n + 1}`} value={plan.facts[n] ?? ""} maxLength={30} placeholder={["e.g. Delivery across Lagos", "e.g. Pay on delivery", "e.g. Shop in Ikeja"][n]} onChange={(e) => { const f = [0, 1, 2].map((k) => plan.facts[k] ?? ""); f[n] = e.target.value; set({ facts: f }); }} className={`${field} py-2.5`} />)}</div>
            </div>
          )}
          <div className="space-y-2.5">
            <label className="block"><span className="text-[14.5px] font-semibold">The voice</span>
              <select name="voice" value={voice} onChange={(e) => setVoice(e.target.value)} className={`${field} mt-2 py-2.5`}>{voices.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            {voice !== "none" && <>
              <Line label="Says at the start" value={plan.sayHook} max={48} onChange={(v) => set({ sayHook: v })} />
              <Line label="Says in the middle" value={plan.sayProof} max={plan.style === "reel" ? 34 : 52} onChange={(v) => set({ sayProof: v })} />
              <Line label="Says at the end" value={plan.sayEnd} max={28} onChange={(v) => set({ sayEnd: v })} />
            </>}
          </div>
          <button disabled={pending} className="h-12 w-full rounded-full bg-[#0a9f5c] text-[15px] font-semibold text-white disabled:opacity-60">{pending ? "Sending…" : "Make my film"}</button>
          <p className="-mt-2 text-center text-[12.5px] text-muted">Check the words are true for your shop. It takes about 5 to 10 minutes.</p>
        </form>
      )}
      {r.error && <p role="alert" className="text-[13.5px] font-medium text-[#c2410c]">{r.error}</p>}
    </div>
  );
}

/** While a film is being made, the page checks again every few seconds. */
export function KeepFresh({ on }: { on: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => router.refresh(), 8000);
    return () => clearInterval(t);
  }, [on, router]);
  return null;
}

/** Admins: make the key the Mac's film worker uses (shown once, to paste into app/.env). */
export function WorkerKey({ has }: { has: boolean }) {
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const line = key ? `FILMS_WORKER_KEY=${key}` : "";
  if (key) return (
    <div className="mt-3 rounded-[14px] bg-white/[.08] p-3 text-[13px] text-white/80">
      <p>Add this line to <code>app/.env</code> on the Mac, then start the worker. It is shown only once.</p>
      <code className="mt-2 block break-all rounded-[10px] bg-black/40 px-3 py-2 text-[12px] text-white">{line}</code>
      <button type="button" onClick={() => navigator.clipboard.writeText(line)} className="mt-2 rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#0b1a12]">Copy</button>
    </div>
  );
  return (
    <button type="button" disabled={busy} onClick={async () => { if (has && !confirm("Make a new worker key? The old one stops working.")) return; setBusy(true); const r = await makeWorkerKey(); setBusy(false); if (r.key) setKey(r.key); }}
      className="mt-3 rounded-full bg-white/[.12] px-3.5 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-60">{busy ? "Making…" : has ? "Make a new worker key" : "Make the worker key"}</button>
  );
}
