"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { assistantHistory, assistantRun, assistantSend, assistantUpload, type RunResult } from "@/app/dashboard/assistant-actions";
import { aiPosterPremium, aiPosterPremiumEdit } from "@/app/dashboard/ai-actions";
import type { ProposedAction, Turn } from "@/lib/assistant/brain";
import type { PosterDoc, SizeKey } from "@/lib/posters/schema";
import { fileToDataUrl } from "../ai/image";
import { CopyButton } from "../copy";
import { Mark } from "../ui";
import { downloadPoster, PosterView } from "../posters/poster-view";

/**
 * Knotfy Assistant: a chat that answers (free) and does things after the seller confirms (posters,
 * posts, links, sales…, charged to the plan exactly like the dashboard buttons).
 */
type Action = ProposedAction & { cost: string };
type Msg =
  | { id: number; role: "user"; text: string; photos?: string[] }
  | { id: number; role: "assistant"; text: string; action?: Action | null; state?: "pending" | "done" | "skipped" }
  | { id: number; role: "result"; result: RunResult };
type Poster = { doc: PosterDoc; linkId: string; photos: string[]; size: SizeKey };

const SUGGEST = ["How much did I make this week?", "Make a poster for my new arrivals", "Which place brings me the most buyers?", "Add a TikTok link"];
let seq = 1;

function Rich({ text }: { text: string }) {
  return <>{text.split("\n").map((line, i) => <p key={i} className={i ? "mt-1.5" : ""}>{line.split(/(\*\*[^*]+\*\*)/g).map((part, j) => (part.startsWith("**") && part.endsWith("**") ? <b key={j} className="font-semibold">{part.slice(2, -2)}</b> : part))}</p>)}</>;
}

export function AssistantDock() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [poster, setPoster] = useState<Poster | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [thinking, startThink] = useTransition();
  const [running, startRun] = useTransition();
  const [uploading, setUploading] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || loaded) return;
    setLoaded(true);
    assistantHistory().then((h) => setMsgs((m) => (m.length ? m : h.map((t) => ({ id: seq++, role: t.role, text: t.text }) as Msg)))).catch(() => {});
  }, [open, loaded]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs, thinking, running]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);

  const history = (): Turn[] => msgs.flatMap((m) => (m.role === "user" || m.role === "assistant" ? [{ role: m.role, text: m.text }] : []));
  const send = (raw?: string) => {
    const t = (raw ?? text).trim();
    if (!t || thinking) return;
    setText(""); setError(null);
    const sent = photos;
    setMsgs((m) => [...m, { id: seq++, role: "user", text: t, photos: sent.length ? sent : undefined }]);
    startThink(async () => {
      const r = await assistantSend({ text: t, history: history(), photos: photos.length, hasPoster: !!poster });
      if (!r.ok) { setError(r.error); return; }
      setMsgs((m) => [...m, { id: seq++, role: "assistant", text: r.reply, action: r.action, state: r.action ? "pending" : undefined }]);
    });
  };
  const run = (id: number, a: Action) => {
    setMsgs((m) => m.map((x) => (x.id === id && x.role === "assistant" ? { ...x, state: "done" } : x)));
    startRun(async () => {
      const r = await assistantRun(a, { photoIds: photos, poster: poster ? { doc: poster.doc, linkId: poster.linkId, photos: poster.photos, size: poster.size } : undefined });
      if (r.ok && r.kind === "posters" && r.design.options[0]) {
        const o = r.design.options[0];
        setPoster({ doc: o.doc, linkId: r.design.ctx.linkId, photos: r.design.ctx.photos, size: o.sizes[0] ?? o.doc.size });
      }
      if (r.ok && r.kind === "poster" && poster) setPoster({ ...poster, doc: r.doc });
      setMsgs((m) => [...m, { id: seq++, role: "result", result: r }]);
    });
  };
  const skip = (id: number) => setMsgs((m) => m.map((x) => (x.id === id && x.role === "assistant" ? { ...x, state: "skipped" } : x)));
  const attach = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true); setError(null);
    try {
      for (const f of [...files].slice(0, 6 - photos.length)) {
        const r = await assistantUpload(await fileToDataUrl(f, 1400, 0.85));
        if (r.ok) setPhotos((p) => [...p, r.id]); else setError(r.error);
      }
    } finally { setUploading(false); if (file.current) file.current.value = ""; }
  };

  const busy = thinking || running;
  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Ask Knotfy" className="fixed bottom-[calc(78px+env(safe-area-inset-bottom))] right-4 z-50 flex h-12 items-center gap-2.5 rounded-full border border-black/[.06] bg-white/80 pl-1.5 pr-4 text-[14.5px] font-semibold tracking-[-0.01em] text-[#1d1d1f] shadow-[0_10px_30px_-10px_rgba(0,0,0,.28),0_1px_2px_rgba(0,0,0,.06)] backdrop-blur-2xl backdrop-saturate-150 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-12px_rgba(0,0,0,.32)] lg:bottom-6 lg:right-6">
          <Orb size={36} /> Ask Knotfy
        </button>
      )}
      {open && (
        <div role="dialog" aria-label="Knotfy Assistant" className="fixed inset-0 z-[60] flex flex-col bg-[#f5f5f7] lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[min(740px,calc(100dvh-48px))] lg:w-[430px] lg:overflow-hidden lg:rounded-[30px] lg:bg-[#f5f5f7] lg:shadow-[0_0_0_1px_rgba(0,0,0,.06),0_40px_100px_-30px_rgba(0,0,0,.45)] lg:backdrop-blur-2xl">
          <header className="flex items-center gap-3 px-5 pb-3 pt-[calc(14px+env(safe-area-inset-top))] lg:pt-4">
            <Orb size={34} thinking={busy} />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold leading-tight tracking-[-0.02em] text-[#1d1d1f]">Knotfy</p>
              <p className="text-[12.5px] leading-tight text-[#86868b]">{busy ? <span className="kn-shimmer font-medium">{running ? "Working on it" : "Thinking"}</span> : "Your assistant · chatting is free"}</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full bg-black/[.06] text-[#6e6e73] transition hover:bg-black/[.1] hover:text-[#1d1d1f]">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </header>
          <div className="mx-5 h-px bg-black/[.06]" />

          <div ref={list} className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {!msgs.length && (
              <div className="flex flex-col items-center pt-8 text-center">
                <Orb size={64} />
                <p className="mt-5 text-[24px] font-semibold leading-tight tracking-[-0.035em] text-[#1d1d1f]">Hi, I&apos;m Knotfy.</p>
                <p className="mt-2 max-w-[290px] text-[14.5px] leading-relaxed text-[#6e6e73]">Ask about your sales, or tell me what to make. I check with you before doing anything.</p>
                <div className="mt-7 grid w-full grid-cols-2 gap-2.5">
                  {SUGGEST.map((s) => <button key={s} onClick={() => send(s)} className="rounded-[18px] border border-black/[.05] bg-white/80 px-3.5 py-3 text-left text-[13.5px] leading-snug text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,.04)] transition hover:bg-white">{s}</button>)}
                </div>
              </div>
            )}
            {msgs.map((m) => m.role === "user" ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[82%] rounded-[22px] bg-[#1d1d1f] px-4 py-2.5 text-[15px] leading-relaxed tracking-[-0.01em] text-white">
                  {m.photos && <div className="mb-2 flex gap-1.5">{m.photos.map((id) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={id} src={`/api/photo/${id}`} alt="" className="h-14 w-14 rounded-xl object-cover" />)}</div>}
                  {m.text}
                </div>
              </div>
            ) : m.role === "assistant" ? (
              <div key={m.id} className="flex gap-2.5">
                <Orb size={24} className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] leading-[1.55] tracking-[-0.01em] text-[#1d1d1f]"><Rich text={m.text} /></div>
                  {m.action && (
                    <div className="mt-3 rounded-[20px] border border-black/[.06] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,.04),0_8px_24px_-14px_rgba(0,0,0,.18)]">
                      <p className="text-[14.5px] font-semibold leading-snug tracking-[-0.01em] text-[#1d1d1f]">{m.action.summary}</p>
                      <span className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11.5px] font-medium ${m.action.cost === "Free" ? "bg-[#e8f8ef] text-[#067a46]" : "bg-black/[.05] text-[#6e6e73]"}`}>{m.action.cost}</span>
                      {m.state === "pending" ? (
                        <div className="mt-3.5 flex gap-2">
                          <button disabled={running} onClick={() => run(m.id, m.action!)} className="h-10 flex-1 rounded-full bg-[#1d1d1f] text-[14px] font-semibold text-white transition hover:bg-black disabled:opacity-40">Do it</button>
                          <button onClick={() => skip(m.id)} className="h-10 flex-1 rounded-full bg-black/[.05] text-[14px] font-medium text-[#1d1d1f] transition hover:bg-black/[.08]">Not now</button>
                        </div>
                      ) : <p className="mt-2 text-[12.5px] text-[#86868b]">{m.state === "done" ? "✓ Confirmed" : "Skipped"}</p>}
                    </div>
                  )}
                </div>
              </div>
            ) : <ResultView key={m.id} r={m.result} photoId={photos[0] ?? null} onPick={(doc, size) => poster && setPoster({ ...poster, doc, size })} />)}
            {busy && <div className="flex items-center gap-2.5"><Orb size={24} thinking /><span className="kn-shimmer text-[14.5px] font-medium">{running ? "Working on it…" : "Thinking…"}</span></div>}
            {error && <p className="rounded-[18px] bg-[#fff4e5] px-4 py-3 text-[13.5px] text-[#9a5b00]">{error}</p>}
          </div>

          <div className="px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-1 lg:px-4 lg:pb-4">
            {photos.length > 0 && (
              <div className="mb-2 flex items-center gap-2 px-1">
                {photos.map((id) => (
                  <span key={id} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photo/${id}`} alt="" className="h-12 w-12 rounded-xl object-cover shadow-[0_0_0_1px_rgba(0,0,0,.06)]" />
                    <button onClick={() => setPhotos((p) => p.filter((x) => x !== id))} aria-label="Remove photo" className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-[#1d1d1f] text-[9px] text-white shadow">✕</button>
                  </span>
                ))}
                <span className="text-[12px] text-[#86868b]">For your poster</span>
              </div>
            )}
            <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-1.5 rounded-[26px] border border-black/[.07] bg-white p-1.5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_10px_30px_-18px_rgba(0,0,0,.25)]">
              <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => attach(e.target.files)} />
              <button type="button" onClick={() => file.current?.click()} disabled={uploading || photos.length >= 6} aria-label="Add photos" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#6e6e73] transition hover:bg-black/[.05] hover:text-[#1d1d1f] disabled:opacity-40">{uploading ? <Dots /> : <Plus />}</button>
              <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} rows={1} placeholder="Ask Knotfy anything" className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-1 py-2 text-[15.5px] leading-snug tracking-[-0.01em] text-[#1d1d1f] outline-none placeholder:text-[#a1a1a6]" />
              <button disabled={!text.trim() || thinking} aria-label="Send" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#1d1d1f] text-white transition disabled:bg-black/[.08] disabled:text-[#a1a1a6]"><Arrow /></button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function ResultView({ r, onPick, photoId }: { r: RunResult; onPick: (doc: PosterDoc, size: SizeKey) => void; photoId?: string | null }) {
  const [sel, setSel] = useState(0);
  const [saving, setSaving] = useState(false);
  const [prem, setPrem] = useState<{ id: string; image: string } | null>(null);
  const [premErr, setPremErr] = useState<string | null>(null);
  const [premAsk, setPremAsk] = useState("");
  const [premBusy, startPrem] = useTransition();
  if (!r.ok) return <p className="ml-[34px] rounded-[18px] bg-[#fff4e5] px-4 py-3 text-[13.5px] text-[#9a5b00]">{r.error}{r.upgrade ? <> <Link href="/dashboard/billing" className="font-medium underline">See plans</Link></> : null}</p>;
  if (r.kind === "text") return (
    <div className="ml-[34px] text-[15px] leading-[1.55] tracking-[-0.01em] text-[#1d1d1f]">
      <p>{r.text}</p>
      {r.copy && <div className="mt-3 rounded-[18px] border border-black/[.06] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]"><p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[#1d1d1f]">{r.copy}</p><div className="mt-3"><CopyButton text={r.copy} /></div></div>}
    </div>
  );
  const docs = r.kind === "posters" ? r.design.options.map((o) => ({ doc: o.doc, size: (o.sizes[0] ?? o.doc.size) as SizeKey, name: o.name })) : [{ doc: r.doc, size: r.doc.size, name: "Edited poster" }];
  const cur = docs[Math.min(sel, docs.length - 1)];
  const save = async () => { setSaving(true); try { await downloadPoster(cur.doc, cur.size, "knotfy-poster"); } finally { setSaving(false); } };
  return (
    <div className="ml-[34px]">
      <p className="text-[15px] leading-[1.55] tracking-[-0.01em] text-[#1d1d1f]">{r.text}</p>
      <div className="mt-2.5"><PosterView doc={cur.doc} size={cur.size} scale={0.45} /></div>
      {docs.length > 1 && (
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {docs.map((d, i) => (
            <button key={i} onClick={() => { setSel(i); onPick(d.doc, d.size); }} className={`overflow-hidden rounded-[10px] ${i === sel ? "shadow-[0_0_0_2px_#0f1a14]" : "shadow-[0_0_0_1px_rgba(0,0,0,.08)]"}`}>
              <PosterView doc={d.doc} size={d.size} scale={0.2} className="!rounded-none !shadow-none" />
            </button>
          ))}
        </div>
      )}
      <div className="mt-2.5 flex gap-2">
        <button onClick={save} disabled={saving} className="h-10 flex-1 rounded-full bg-[#1d1d1f] text-[14px] font-semibold text-white disabled:opacity-50">{saving ? "Preparing…" : "Download"}</button>
        <Link href="/dashboard/studio?tab=poster" className="grid h-10 flex-1 place-items-center rounded-full bg-black/[.05] text-[14px] font-medium text-[#1d1d1f] hover:bg-black/[.08]">Open in Studio</Link>
      </div>
      {r.kind === "posters" && (
        <div className="mt-3 rounded-[20px] bg-[#1d1d1f] p-4 text-white">
          <p className="text-[14px] font-semibold">✦ AI redesign</p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-white/70">A full-quality remake of this design&apos;s original artwork for your business. About 1–2 minutes · 2 poster credits.</p>
          {!prem && <button disabled={premBusy} onClick={() => { setPremErr(null); startPrem(async () => { const x = await aiPosterPremium({ templateId: r.design.options[Math.min(sel, r.design.options.length - 1)].templateId, linkId: r.design.ctx.linkId, brief: r.brief, price: r.price, photoId: photoId ?? r.design.ctx.photos[0] ?? null }); if (x.ok) setPrem({ id: x.id, image: x.image }); else setPremErr(x.error); }); }} className="mt-3 h-10 w-full rounded-full bg-[#00c46a] text-[14px] font-semibold text-[#06140c] disabled:opacity-60">{premBusy ? "Designing… (keep this open)" : "Redesign this one"}</button>}
          {premErr && <p className="mt-2 text-[12.5px] text-[#ffd8a8]">{premErr}</p>}
          {prem && (
            <div className="mt-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={prem.image} alt="AI redesigned poster" className={`w-full rounded-[14px] ${premBusy ? "opacity-60" : ""}`} />
              <form onSubmit={(e) => { e.preventDefault(); if (!premAsk.trim()) return; startPrem(async () => { const x = await aiPosterPremiumEdit({ id: prem.id, request: premAsk }); if (x.ok) { setPrem({ id: x.id, image: x.image }); setPremAsk(""); } else setPremErr(x.error); }); }} className="mt-2.5 flex gap-1.5">
                <input value={premAsk} onChange={(e) => setPremAsk(e.target.value)} placeholder="Change something · 1 credit" className="h-10 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-[14px] text-white outline-none placeholder:text-white/50" />
                <button disabled={premBusy || !premAsk.trim()} className="h-10 shrink-0 rounded-full bg-white px-4 text-[13.5px] font-semibold text-[#1d1d1f] disabled:opacity-40">{premBusy ? "…" : "Send"}</button>
              </form>
              <a href={`${prem.image}?download=1`} className="mt-2 grid h-10 place-items-center rounded-full bg-[#00c46a] text-[14px] font-semibold text-[#06140c]">Download</a>
            </div>
          )}
        </div>
      )}
      {r.kind === "posters" && r.design.caption && <div className="mt-3 rounded-[18px] border border-black/[.06] bg-white p-4"><p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#1d1d1f]">{r.design.caption}</p><div className="mt-2"><CopyButton text={r.design.caption} /></div></div>}
    </div>
  );
}

/** The assistant's face: the Knotfy mark, breathing softly; a turning green ring while it thinks. */
function Orb({ size = 32, thinking = false, className = "" }: { size?: number; thinking?: boolean; className?: string }) {
  return <span className={`kn-orb ${thinking ? "is-thinking" : ""} ${className}`} style={{ width: size, height: size }}><Mark size={size} /></span>;
}
const Plus = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>;
const Arrow = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>;
const Dots = () => <span className="inline-flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" style={{ animationDelay: `${i * 120}ms` }} />)}</span>;
