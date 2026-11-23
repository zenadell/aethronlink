"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { assistantHistory, assistantRun, assistantSend, assistantUpload, type RunResult } from "@/app/dashboard/assistant-actions";
import type { ProposedAction, Turn } from "@/lib/assistant/brain";
import type { PosterDoc, SizeKey } from "@/lib/posters/schema";
import { fileToDataUrl } from "../ai/image";
import { CopyButton } from "../copy";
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

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Ask Knotfy" className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-4 z-50 flex h-12 items-center gap-2 rounded-full bg-[#0f1a14] pl-3.5 pr-4 text-[14px] font-semibold text-white shadow-[0_14px_34px_-12px_rgba(0,0,0,.55)] transition hover:scale-[1.03] lg:bottom-6 lg:right-6">
          <Spark className="h-5 w-5 text-[#00c46a]" /> Ask Knotfy
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-[#f7f7f5] lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[min(720px,calc(100dvh-48px))] lg:w-[420px] lg:overflow-hidden lg:rounded-[26px] lg:shadow-[0_0_0_1px_rgba(0,0,0,.06),0_30px_80px_-24px_rgba(0,0,0,.45)]">
          <div className="flex items-center gap-3 border-b border-black/[.06] bg-white px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#0f1a14]"><Spark className="h-[18px] w-[18px] text-[#00c46a]" /></span>
            <div className="min-w-0 flex-1"><p className="text-[15px] font-semibold leading-tight">Knotfy Assistant</p><p className="text-[12px] text-muted">Chatting is free · actions ask first</p></div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-black/[.05] hover:text-ink">✕</button>
          </div>

          <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {!msgs.length && (
              <div className="pt-6 text-center">
                <p className="text-[17px] font-semibold tracking-[-0.01em]">How can I help today?</p>
                <p className="mx-auto mt-1 max-w-[280px] text-[13px] text-muted">Ask about your sales, or tell me to make a poster, write a post, add a link or log a sale.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {SUGGEST.map((s) => <button key={s} onClick={() => send(s)} className="rounded-full bg-white px-3.5 py-2 text-[13px] text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.08)] hover:text-ink">{s}</button>)}
                </div>
              </div>
            )}
            {msgs.map((m) => m.role === "user" ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-[18px] rounded-br-[6px] bg-[#0f1a14] px-3.5 py-2.5 text-[14px] leading-relaxed text-white">
                  {m.photos && <div className="mb-2 flex gap-1.5">{m.photos.map((id) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={id} src={`/api/photo/${id}`} alt="" className="h-12 w-12 rounded-lg object-cover" />)}</div>}
                  {m.text}
                </div>
              </div>
            ) : m.role === "assistant" ? (
              <div key={m.id} className="max-w-[92%]">
                <div className="rounded-[18px] rounded-bl-[6px] bg-white px-3.5 py-2.5 text-[14px] leading-relaxed text-ink shadow-[0_0_0_1px_rgba(0,0,0,.05)]"><Rich text={m.text} /></div>
                {m.action && (
                  <div className="mt-2 rounded-[18px] bg-white p-3 shadow-[0_0_0_1px_rgba(0,0,0,.08)]">
                    <p className="text-[13.5px] font-medium">{m.action.summary}</p>
                    <p className="mt-0.5 text-[12px] text-muted">{m.action.cost}</p>
                    {m.state === "pending" ? (
                      <div className="mt-2.5 flex gap-2">
                        <button disabled={running} onClick={() => run(m.id, m.action!)} className="h-9 rounded-full bg-[#0f1a14] px-4 text-[13px] font-semibold text-white disabled:opacity-50">Do it</button>
                        <button onClick={() => skip(m.id)} className="h-9 rounded-full px-3 text-[13px] text-muted hover:text-ink">Not now</button>
                      </div>
                    ) : <p className="mt-1.5 text-[12px] text-faint">{m.state === "done" ? "Confirmed" : "Skipped"}</p>}
                  </div>
                )}
              </div>
            ) : <ResultView key={m.id} r={m.result} onPick={(doc, size) => poster && setPoster({ ...poster, doc, size })} />)}
            {(thinking || running) && <div className="flex items-center gap-1.5 px-1 py-2 text-[13px] text-muted"><Dots /> {running ? "Working on it…" : "Thinking…"}</div>}
            {error && <p className="rounded-2xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">{error}</p>}
          </div>

          <div className="border-t border-black/[.06] bg-white px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 lg:pb-3">
            {photos.length > 0 && (
              <div className="mb-2 flex items-center gap-1.5">
                {photos.map((id) => (
                  <span key={id} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photo/${id}`} alt="" className="h-11 w-11 rounded-lg object-cover" />
                    <button onClick={() => setPhotos((p) => p.filter((x) => x !== id))} aria-label="Remove photo" className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-black/70 text-[10px] text-white">✕</button>
                  </span>
                ))}
                <span className="text-[11.5px] text-muted">Used for posters</span>
              </div>
            )}
            <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2">
              <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => attach(e.target.files)} />
              <button type="button" onClick={() => file.current?.click()} disabled={uploading || photos.length >= 6} aria-label="Add photos" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-black/[.05] text-ink-2 hover:bg-black/[.08] disabled:opacity-40">{uploading ? <Dots /> : <Clip />}</button>
              <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} rows={1} placeholder="Message Knotfy…" className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] bg-black/[.04] px-4 py-2.5 text-[15px] outline-none placeholder:text-faint focus:bg-black/[.06]" />
              <button disabled={!text.trim() || thinking} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#0f1a14] text-white disabled:opacity-30"><Arrow /></button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function ResultView({ r, onPick }: { r: RunResult; onPick: (doc: PosterDoc, size: SizeKey) => void }) {
  const [sel, setSel] = useState(0);
  const [saving, setSaving] = useState(false);
  if (!r.ok) return <p className="max-w-[92%] rounded-2xl bg-warn-soft px-3.5 py-2.5 text-[13.5px] text-warn">{r.error}{r.upgrade ? <> <Link href="/dashboard/billing" className="font-medium underline">See plans</Link></> : null}</p>;
  if (r.kind === "text") return (
    <div className="max-w-[92%] rounded-[18px] rounded-bl-[6px] bg-white px-3.5 py-2.5 text-[14px] leading-relaxed shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
      <p>{r.text}</p>
      {r.copy && <div className="mt-2 rounded-xl bg-[#f6f6f3] p-3"><p className="whitespace-pre-wrap text-[13.5px] text-ink-2">{r.copy}</p><div className="mt-2"><CopyButton text={r.copy} /></div></div>}
    </div>
  );
  const docs = r.kind === "posters" ? r.design.options.map((o) => ({ doc: o.doc, size: (o.sizes[0] ?? o.doc.size) as SizeKey, name: o.name })) : [{ doc: r.doc, size: r.doc.size, name: "Edited poster" }];
  const cur = docs[Math.min(sel, docs.length - 1)];
  const save = async () => { setSaving(true); try { await downloadPoster(cur.doc, cur.size, "knotfy-poster"); } finally { setSaving(false); } };
  return (
    <div className="max-w-[92%] rounded-[18px] rounded-bl-[6px] bg-white p-3 shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
      <p className="px-0.5 text-[14px] leading-relaxed">{r.text}</p>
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
        <button onClick={save} disabled={saving} className="h-9 flex-1 rounded-full bg-[#0f1a14] text-[13px] font-semibold text-white disabled:opacity-50">{saving ? "Preparing…" : "Download"}</button>
        <Link href="/dashboard/studio?tab=poster" className="grid h-9 place-items-center rounded-full px-3 text-[13px] text-muted hover:text-ink">Open in Studio</Link>
      </div>
      {r.kind === "posters" && r.design.caption && <div className="mt-2.5 rounded-xl bg-[#f6f6f3] p-3"><p className="whitespace-pre-wrap text-[13px] text-ink-2">{r.design.caption}</p><div className="mt-2"><CopyButton text={r.design.caption} /></div></div>}
    </div>
  );
}

const Spark = ({ className = "" }: { className?: string }) => <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden><path d="M12 2.5l1.9 5.4 5.6 2-5.6 2L12 17.3l-1.9-5.4-5.6-2 5.6-2L12 2.5zM19 14.5l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9.9-2.4z" /></svg>;
const Arrow = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>;
const Clip = () => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3.5" y="5" width="17" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M20.5 15.5l-4.2-4.2a1.5 1.5 0 0 0-2.1 0L6 19" /></svg>;
const Dots = () => <span className="inline-flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" style={{ animationDelay: `${i * 120}ms` }} />)}</span>;
