"use client";
import { ShowcaseStudio, type Saved } from "./showcase-studio";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteAd, openSwap, prepareSwap, suggestSignatureCopy, suggestSwapCopy, type SwapView } from "@/app/admin/ads/actions";
import { fileToDataUrl } from "../ai/image";
import { inputCls } from "../ui";

type Design = { id: string; name: string; preview: string };
type Recent = { id: string; name: string; when: string };
type Size = "square" | "portrait" | "story";
const SIZES: { id: Size; label: string; hint: string }[] = [
  { id: "square", label: "Square", hint: "1080 × 1080 · feed" },
  { id: "portrait", label: "Portrait", hint: "1080 × 1350 · Instagram, Facebook" },
  { id: "story", label: "Story", hint: "1080 × 1920 · Status, Stories, TikTok" },
];
const LAYOUTS = [
  { id: "statement", name: "Bold words" }, { id: "minimal", name: "Minimal" }, { id: "stat", name: "Big offer" }, { id: "steps", name: "How it works" },
  { id: "phone", name: "Phone screen", photo: true }, { id: "product", name: "Photo card", photo: true }, { id: "magazine", name: "Magazine", photo: true },
  { id: "arch", name: "Arch", photo: true }, { id: "badge", name: "Round photo", photo: true }, { id: "duo", name: "Two photos", photo: true }, { id: "event", name: "Event" },
] as const;
const ACCENTS = ["emerald", "gold", "rose", "royal", "sunset", "violet", "ocean", "jade", "sunrise", "aurora", "plum"];
const SWATCH: Record<string, string> = { emerald: "#00c46a", gold: "#d9b45f", rose: "#ff7a95", royal: "#6f9bff", sunset: "#ff8f45", violet: "#b48cff", ocean: "linear-gradient(170deg,#01102f,#1f6bff)", jade: "linear-gradient(170deg,#020f08,#0a8a4e)", sunrise: "linear-gradient(170deg,#22073a,#ff5a3c)", aurora: "linear-gradient(170deg,#021320,#12b89a)", plum: "linear-gradient(170deg,#12031f,#6c2bd9)" };
const TYPES = [{ id: "modern", name: "Modern" }, { id: "elegant", name: "Elegant serif" }, { id: "bold", name: "Bold caps" }, { id: "classic", name: "Classic" }, { id: "playful", name: "Playful" }];
const PATTERNS = ["none", "dots", "grid", "diagonal", "rings"];

const chip = (on: boolean) => `rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${on ? "bg-ink text-white" : "bg-black/[.05] text-ink-2 hover:bg-black/[.08]"}`;
const label = "mb-1.5 block text-[12.5px] font-medium text-ink-2";

async function drawPng(body: Record<string, unknown>) {
  const res = await fetch("/api/admin/ads/render", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`The poster couldn't be drawn (${res.status}).`);
  const shrunk = JSON.parse(res.headers.get("X-Shrunk") || "[]") as { id: string; pct: number }[];
  const name = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "knotfy-ad.png";
  return { blob: await res.blob(), shrunk, name };
}
function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Live preview: redraws (debounced) whenever the request changes; the picture is the full-size PNG. */
function usePreview(body: Record<string, unknown> | null) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shrunk, setShrunk] = useState<{ id: string; pct: number }[]>([]);
  const key = body ? JSON.stringify(body) : "";
  const seq = useRef(0);
  useEffect(() => {
    if (!key) return;
    const n = ++seq.current;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const r = await drawPng(JSON.parse(key));
        if (n !== seq.current) return;
        setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(r.blob); });
        setShrunk(r.shrunk); setError("");
      } catch (e) { if (n === seq.current) setError(e instanceof Error ? e.message : "Couldn't draw the poster."); }
      finally { if (n === seq.current) setBusy(false); }
    }, 450);
    return () => clearTimeout(t);
  }, [key]);
  return { url, busy, error, shrunk };
}

function Preview({ url, busy, error, ratio, before }: { url: string | null; busy: boolean; error: string; ratio: number; before?: string | null }) {
  const [showBefore, setShowBefore] = useState(false);
  const shown = showBefore && before ? before : url;
  return (
    <div className="xl:sticky xl:top-20">
      <div className="relative overflow-hidden rounded-[22px] bg-[#e9e6df] shadow-[0_0_0_1px_rgba(0,0,0,.06),0_18px_40px_-24px_rgba(0,0,0,.35)]" style={{ aspectRatio: String(ratio) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shown && <img src={shown} alt="Poster preview" className="h-full w-full object-contain" />}
        {busy && <span className="absolute right-3 top-3 h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-brand" />}
        {!url && !busy && !error && <p className="absolute inset-0 grid place-items-center text-[13px] text-muted">Preview appears here</p>}
      </div>
      {error && <p className="mt-2 text-[13px] text-danger">{error}</p>}
      {before && (
        <button type="button" onPointerDown={() => setShowBefore(true)} onPointerUp={() => setShowBefore(false)} onPointerLeave={() => setShowBefore(false)} className="mt-2 rounded-full bg-black/[.05] px-3 py-1.5 text-[12.5px] font-medium text-ink-2">Hold to see the original</button>
      )}
    </div>
  );
}

function SizePicker({ size, setSize, extra }: { size: string; setSize: (s: Size | "original") => void; extra?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {extra && <button type="button" onClick={() => setSize("original")} className={chip(size === "original")} title="The design's own shape, 1080 wide">Original shape</button>}
      {SIZES.map((s) => <button key={s.id} type="button" onClick={() => setSize(s.id)} className={chip(size === s.id)} title={s.hint}>{s.label}</button>)}
    </div>
  );
}

function Downloads({ body, sizes }: { body: Record<string, unknown>; sizes: (Size | "original")[] }) {
  const [busy, setBusy] = useState("");
  const get = async (s: Size | "original") => { setBusy(s); try { const r = await drawPng({ ...body, size: s, download: true }); save(r.blob, r.name); } finally { setBusy(""); } };
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => get(body.size as Size)} disabled={!!busy} className="inline-flex h-11 items-center rounded-full bg-brand px-5 text-[14px] font-semibold text-white disabled:opacity-60">{busy === body.size ? "Preparing…" : "Download PNG"}</button>
      <button type="button" disabled={!!busy} onClick={async () => { for (const s of sizes) await get(s); }} className="inline-flex h-11 items-center rounded-full bg-black/[.06] px-5 text-[14px] font-semibold text-ink disabled:opacity-60">{busy && busy !== body.size ? `Preparing ${busy}…` : "All three sizes"}</button>
    </div>
  );
}

/* ── Knotfy designs (our own Signature layouts) ── */
function SignatureTab({ ai }: { ai: boolean }) {
  const [layout, setLayout] = useState<string>("statement");
  const [size, setSize] = useState<Size>("portrait");
  const [accent, setAccent] = useState("emerald");
  const [type, setType] = useState("modern");
  const [pattern, setPattern] = useState("none");
  const [copy, setCopy] = useState({ kicker: "For WhatsApp sellers", headline: "Buyers trust you before you say a word", sub: "One link with your products, prices, delivery info and all your socials.", cta: "Get your link", stat: "ONE LINK", points: "Add your products\nShare your link\nBuyers chat ready to pay" });
  const [photo, setPhoto] = useState<string | null>(null);
  const [brief, setBrief] = useState("");
  const [thinking, setThinking] = useState(false);
  const [note, setNote] = useState("");
  const needsPhoto = LAYOUTS.find((l) => l.id === layout && "photo" in l);
  const body = useMemo(() => ({ kind: "signature", layout, size, accent, type, pattern, photo, copy: { ...copy, points: copy.points.split("\n").map((s) => s.trim()).filter(Boolean) } }), [layout, size, accent, type, pattern, photo, copy]);
  const pv = usePreview(body);
  const set = (k: keyof typeof copy) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setCopy((c) => ({ ...c, [k]: e.target.value }));
  const suggest = async () => {
    setThinking(true); setNote("");
    const r = await suggestSignatureCopy(brief, layout).catch(() => null);
    setThinking(false);
    if (!r?.ok) { setNote(r?.error ?? "The AI couldn't write this one."); return; }
    const c = r.copy;
    setCopy({ kicker: c.kicker, headline: c.headline, sub: c.sub, cta: c.cta, stat: c.stat || copy.stat, points: c.points.length ? c.points.join("\n") : copy.points });
    setAccent(c.accent); setType(c.type); setPattern(c.pattern);
  };
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
      <div className="order-2 min-w-0 space-y-5 xl:order-1">
        <section className="glass-card rounded-[24px] p-5">
          <span className={label}>Layout</span>
          <div className="flex flex-wrap gap-1.5">{LAYOUTS.map((l) => <button key={l.id} type="button" onClick={() => setLayout(l.id)} className={chip(layout === l.id)}>{l.name}</button>)}</div>
          {needsPhoto && (
            <div className="mt-4 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photo && <img src={photo} alt="" className="h-14 w-14 rounded-xl object-cover" />}
              <label className="inline-flex h-10 cursor-pointer items-center rounded-full bg-black/[.06] px-4 text-[13.5px] font-medium">
                {photo ? "Change picture" : layout === "phone" ? "Add an app screenshot" : "Add a photo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await fileToDataUrl(f, 1600, 0.9)); e.target.value = ""; }} />
              </label>
              {photo && <button type="button" onClick={() => setPhoto(null)} className="text-[13px] text-muted">Remove</button>}
            </div>
          )}
        </section>

        <section className="glass-card space-y-3 rounded-[24px] p-5">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1">
              <span className={label}>What should this ad say? (for the AI)</span>
              <input value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="e.g. Sellers tired of buyers asking “are you real?”" className={inputCls} />
            </div>
            <button type="button" onClick={suggest} disabled={!ai || thinking} title={ai ? "" : "AI is off in this environment"} className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#7b61ff] to-[#0a84ff] px-5 text-[13.5px] font-semibold text-white disabled:opacity-50">{thinking ? "Writing…" : "✦ Suggest words"}</button>
          </div>
          {note && <p className="text-[13px] text-danger">{note}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div><span className={label}>Small line on top</span><input value={copy.kicker} onChange={set("kicker")} className={inputCls} /></div>
            <div><span className={label}>Button</span><input value={copy.cta} onChange={set("cta")} className={inputCls} /></div>
          </div>
          <div><span className={label}>Headline</span><input value={copy.headline} onChange={set("headline")} className={inputCls} /></div>
          <div><span className={label}>Supporting line</span><input value={copy.sub} onChange={set("sub")} className={inputCls} /></div>
          {(layout === "stat" || layout === "badge" || layout === "event") && <div><span className={label}>{layout === "event" ? "Date" : "Big offer (must be true)"}</span><input value={copy.stat} onChange={set("stat")} className={inputCls} /></div>}
          {(layout === "steps" || layout === "event") && <div><span className={label}>{layout === "steps" ? "Steps (one per line)" : "Details (one per line)"}</span><textarea value={copy.points} onChange={set("points")} rows={3} className={`${inputCls} h-auto py-2`} /></div>}
        </section>

        <section className="glass-card space-y-4 rounded-[24px] p-5">
          <div><span className={label}>Colour</span><div className="flex flex-wrap gap-2">{ACCENTS.map((a) => <button key={a} type="button" onClick={() => setAccent(a)} title={a} aria-label={a} className={`h-8 w-8 rounded-full ring-offset-2 transition ${accent === a ? "ring-2 ring-ink" : ""}`} style={{ background: SWATCH[a] }} />)}</div></div>
          <div><span className={label}>Type</span><div className="flex flex-wrap gap-1.5">{TYPES.map((t) => <button key={t.id} type="button" onClick={() => setType(t.id)} className={chip(type === t.id)}>{t.name}</button>)}</div></div>
          <div><span className={label}>Background pattern</span><div className="flex flex-wrap gap-1.5">{PATTERNS.map((p) => <button key={p} type="button" onClick={() => setPattern(p)} className={chip(pattern === p)}>{p === "none" ? "None" : p[0].toUpperCase() + p.slice(1)}</button>)}</div></div>
        </section>
      </div>
      <div className="order-1 w-full min-w-0 max-w-[440px] space-y-3 xl:order-2 xl:max-w-none">
        <SizePicker size={size} setSize={(s) => s !== "original" && setSize(s)} />
        <Preview url={pv.url} busy={pv.busy} error={pv.error} ratio={1080 / (size === "square" ? 1080 : size === "portrait" ? 1350 : 1920)} />
        <Downloads body={body} sizes={["square", "portrait", "story"]} />
      </div>
    </div>
  );
}

/* ── Finished posters (Pinterest-style): only the words change ── */
function SwapEditor({ ad, ai, onClose }: { ad: SwapView; ai: boolean; onClose: () => void }) {
  const [edits, setEdits] = useState<Record<string, string>>(() => Object.fromEntries(ad.lines.map((l) => [l.id, ad.state.edits[l.id] ?? l.text])));
  const [fonts, setFonts] = useState<Record<string, string>>(ad.state.fonts ?? {});
  const [size, setSize] = useState<Size | "original">((ad.state.size as Size) || "original");
  const [fit, setFit] = useState<"fit" | "fill">(ad.state.fit === "fill" ? "fill" : "fit");
  const [brief, setBrief] = useState("");
  const [thinking, setThinking] = useState(false);
  const [note, setNote] = useState("");
  const body = useMemo(() => ({ kind: "swap", id: ad.id, edits, fonts, size, fit }), [ad.id, edits, fonts, size, fit]);
  const pv = usePreview(body);
  const original = usePreview(useMemo(() => ({ kind: "swap", id: ad.id, edits: {}, size, fit, peek: true }), [ad.id, size, fit]));
  const [ratio, setRatio] = useState(1);
  useEffect(() => { if (!pv.url) return; const i = new Image(); i.onload = () => setRatio(i.naturalWidth / i.naturalHeight); i.src = pv.url; }, [pv.url]);
  const suggest = async () => {
    setThinking(true); setNote("");
    const r = await suggestSwapCopy(ad.id, brief).catch(() => null);
    setThinking(false);
    if (!r?.ok) { setNote(r?.error ?? "The AI couldn't write this one."); return; }
    setEdits((e) => ({ ...e, ...r.edits }));
  };
  const shrunk = new Map(pv.shrunk.map((s) => [s.id, s.pct]));
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
      <div className="order-2 min-w-0 space-y-5 xl:order-1">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={onClose} className="text-[14px] text-muted">← All designs</button>
          <p className="truncate text-[14px] font-medium">{ad.name}</p>
        </div>
        <section className="glass-card space-y-3 rounded-[24px] p-5">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1">
              <span className={label}>What should this ad say? (for the AI)</span>
              <input value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="e.g. One link that makes buyers trust you" className={inputCls} />
            </div>
            <button type="button" onClick={suggest} disabled={!ai || thinking} title={ai ? "" : "AI is off in this environment"} className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#7b61ff] to-[#0a84ff] px-5 text-[13.5px] font-semibold text-white disabled:opacity-50">{thinking ? "Writing…" : "✦ Suggest words"}</button>
          </div>
          {note && <p className="text-[13px] text-danger">{note}</p>}
          <p className="text-[12.5px] text-muted">Each box is one line of words on the poster. Change the words; the font, size, colour and position stay the designer&apos;s. Empty a box to remove that line.</p>
          <ul className="space-y-2.5">
            {ad.lines.map((l) => {
              const v = edits[l.id] ?? "";
              const changed = v.trim() !== l.text.trim();
              const lettering = l.score < 0.6;
              return (
                <li key={l.id} className={`rounded-2xl p-3 ${changed ? "bg-white shadow-[0_0_0_1.5px_var(--brand)]" : "bg-white/60 shadow-[0_0_0_1px_rgba(0,0,0,.07)]"}`}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px] text-muted">
                    <span className="truncate">Was: “{l.text}”</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <select value={fonts[l.id] ?? ""} onChange={(e) => setFonts((f) => { const n = { ...f }; if (e.target.value) n[l.id] = e.target.value; else delete n[l.id]; return n; })} className="max-w-[170px] rounded-md bg-transparent text-[12px] text-ink-2 outline-none" aria-label="Font for this line">
                        <option value="">{l.family ? `${l.family} ${l.weight}` : "Font"}{lettering ? "" : " (matched)"}</option>
                        {ad.families.filter((f) => f !== `${l.family}|${l.weight}`).map((f) => <option key={f} value={f}>{f.replace("|", " ")}</option>)}
                      </select>
                      · ~{l.room} letters
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input value={v} onChange={(e) => setEdits((x) => ({ ...x, [l.id]: e.target.value }))} className={inputCls} />
                    {changed && <button type="button" onClick={() => setEdits((x) => ({ ...x, [l.id]: l.text }))} className="shrink-0 rounded-full bg-black/[.05] px-3 text-[12.5px] font-medium text-ink-2">Undo</button>}
                  </div>
                  {lettering && changed && !fonts[l.id] && <p className="mt-1.5 text-[12px] text-warn">This line is drawn lettering ({Math.round(l.score * 100)}% font match), so no font reproduces it exactly. Pick the poster&apos;s own font from the list above, or keep its words.</p>}
                  {shrunk.has(l.id) && <p className="mt-1.5 text-[12px] text-warn">Shrunk to {shrunk.get(l.id)}% to fit the space. Fewer words keep the designer&apos;s size.</p>}
                </li>
              );
            })}
          </ul>
          {ad.notes.length > 0 && <details className="text-[12.5px] text-muted"><summary className="cursor-pointer">Notes from reading the poster</summary><ul className="mt-2 list-disc space-y-1 pl-5">{ad.notes.map((n, i) => <li key={i}>{n}</li>)}</ul></details>}
        </section>
      </div>
      <div className="order-1 w-full min-w-0 max-w-[440px] space-y-3 xl:order-2 xl:max-w-none">
        <SizePicker size={size} setSize={setSize} extra />
        {size !== "original" && (
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setFit("fit")} className={chip(fit === "fit")} title="The whole poster, background extended">Whole poster</button>
            <button type="button" onClick={() => setFit("fill")} className={chip(fit === "fill")} title="Fills the frame, edges cropped">Fill (crop edges)</button>
          </div>
        )}
        <Preview url={pv.url} busy={pv.busy} error={pv.error} ratio={ratio} before={original.url} />
        <Downloads body={body} sizes={["square", "portrait", "story"]} />
      </div>
    </div>
  );
}

function SwapTab({ ai, tools, designs, recent }: { ai: boolean; tools: boolean; designs: Design[]; recent: Recent[] }) {
  const router = useRouter();
  const [ad, setAd] = useState<SwapView | null>(null);
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [late, setLate] = useState(false);
  const [q, setQ] = useState("");
  const list = useMemo(() => designs.filter((d) => !q.trim() || d.name.toLowerCase().includes(q.trim().toLowerCase())), [designs, q]);
  const run = useCallback(async (input: { templateId?: string; image?: string; name?: string }, what: string) => {
    setWorking(what); setError(""); setLate(false);
    try {
      // A big poster can take longer than one request may wait. The service keeps going and remembers
      // the result, so asking again picks it up as soon as it's ready.
      let r = await prepareSwap(input);
      for (let i = 0; i < 2 && !r.ok && /longer than/.test(r.error); i++) {
        setLate(true);
        r = await prepareSwap(input);
      }
      if (!r.ok) setError(r.error); else { setAd(r.ad); router.refresh(); }
    } catch { setError("That didn't work. Try again, or a smaller image."); }
    finally { setWorking(""); }
  }, [router]);
  if (ad) return <SwapEditor ad={ad} ai={ai} onClose={() => setAd(null)} />;
  return (
    <div className="space-y-5">
      {!tools && <p className="rounded-2xl bg-warn-soft px-4 py-3 text-[13.5px] text-warn">The poster tools service isn&apos;t set up in this environment (POSTER_TOOLS_URL and POSTER_TOOLS_KEY). It reads the words, erases them cleanly and matches the fonts, so new designs can&apos;t be opened here. Posters already opened still work.</p>}
      {working && <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[13.5px] shadow-[0_0_0_1px_rgba(0,0,0,.06)]"><span className="h-4 w-4 animate-spin rounded-full border-2 border-black/10 border-t-brand" />Reading “{working}”: finding every line, erasing it cleanly and matching its font. {late ? "Big poster: still working, nearly there." : "The first time can take a few minutes."}</div>}
      {error && <p className="rounded-2xl bg-[#fff1f0] px-4 py-3 text-[13.5px] text-danger">{error}</p>}
      {recent.length > 0 && (
        <section className="glass-card rounded-[24px] p-5">
          <h2 className="text-[15px] font-semibold">Carry on with</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {recent.map((r) => (
              <li key={r.id} className="flex items-center gap-1 rounded-full bg-white py-1 pl-3.5 pr-1 shadow-[0_0_0_1px_rgba(0,0,0,.07)]">
                <button type="button" onClick={async () => { const v = await openSwap(r.id); if (v) setAd(v); }} className="text-[13px] font-medium">{r.name}</button>
                <span className="text-[11.5px] text-muted">{r.when}</span>
                <button type="button" onClick={async () => { if (confirm(`Delete “${r.name}”? The design itself stays in the library.`)) { await deleteAd(r.id); router.refresh(); } }} aria-label="Delete" className="grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-black/[.05]">×</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="glass-card rounded-[24px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold">Pick a design</h2>
            <p className="text-[12.5px] text-muted">From the poster library, or upload a finished design you have the rights to use.</p>
          </div>
          <div className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className={`${inputCls} w-40`} />
            <label className={`inline-flex h-11 cursor-pointer items-center rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white ${working || !tools ? "pointer-events-none opacity-50" : ""}`}>
              Upload a poster
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run({ image: await fileToDataUrl(f, 2000, 0.95), name: f.name }, f.name); }} />
            </label>
          </div>
        </div>
        {!list.length ? <p className="mt-6 text-center text-[13.5px] text-muted">No designs yet. Upload one, or import some in Posters → Library.</p> : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {list.map((d) => (
              <button key={d.id} type="button" disabled={!!working || !tools} onClick={() => run({ templateId: d.id }, d.name)} className="group overflow-hidden rounded-[16px] bg-white text-left shadow-[0_0_0_1px_rgba(17,24,20,.07)] transition hover:shadow-[0_0_0_1.5px_var(--brand)] disabled:opacity-60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.preview} alt="" loading="lazy" className="aspect-[4/5] w-full bg-[#efece6] object-cover" />
                <p className="truncate p-2.5 text-[12.5px] font-medium">{d.name}</p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AdStudio({ ai, designs, saved }: { ai: boolean; tools?: boolean; designs: Design[]; recent?: Recent[]; saved: Saved[] }) {
  const [tab, setTab] = useState<"signature" | "swap">("signature");
  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-full bg-black/[.05] p-1">
        <button type="button" onClick={() => setTab("signature")} className={`rounded-full px-4 py-2 text-[13.5px] font-medium ${tab === "signature" ? "bg-white text-ink shadow-sm" : "text-ink-2"}`}>Knotfy designs</button>
        <button type="button" onClick={() => setTab("swap")} className={`rounded-full px-4 py-2 text-[13.5px] font-medium ${tab === "swap" ? "bg-white text-ink shadow-sm" : "text-ink-2"}`}>Pinterest posters</button>
      </div>
      {tab === "signature" ? <SignatureTab ai={ai} /> : <ShowcaseStudio ads designs={designs} saved={saved} />}
    </div>
  );
}
