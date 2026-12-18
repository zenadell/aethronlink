"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { assistantHistory, assistantRun, assistantSend, assistantUpload, type Go, type RunResult } from "@/app/dashboard/assistant-actions";
import type { ProposedAction, Turn } from "@/lib/assistant/brain";
import { fileToDataUrl } from "../ai/image";
import { CopyButton } from "../copy";
import { Orb } from "./orb";
import { startTour, TOURS, type TourKey } from "@/lib/tours";
export { Orb };

/**
 * Knotfy Assistant: a chat that answers (free) and does things after the seller confirms (posters,
 * posts, links, sales…, charged to the plan exactly like the dashboard buttons).
 */
type Action = ProposedAction & { cost: string };
type Msg =
  | { id: number; role: "user"; text: string; photos?: string[] }
  | { id: number; role: "assistant"; text: string; action?: Action | null; state?: "pending" | "done" | "skipped"; go?: Go | null; tour?: string | null }
  | { id: number; role: "result"; result: RunResult };
type Poster = { id: string }; // the Signature poster changes apply to

// Written the way sellers actually ask; most have never used a dashboard before.
const SUGGEST = ["What should I do next?", "Put my business on Google", "How do I add my products and prices?", "How do I put my link in my Instagram bio?"];

/** "Take me there": opens the exact spot (Profile fields light up with a tip). Closes the chat on phones. */
function GoButton({ go, onGo }: { go: Go; onGo: () => void }) {
  return <Link href={go.href} onClick={onGo} className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-[#0a9f5c] px-4 text-[14px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(10,159,92,.8)]">{go.label} <span aria-hidden>→</span></Link>;
}
let seq = 1;

function Rich({ text }: { text: string }) {
  return <>{text.split("\n").map((line, i) => <p key={i} className={i ? "mt-1.5" : ""}>{line.split(/(\*\*[^*]+\*\*)/g).map((part, j) => (part.startsWith("**") && part.endsWith("**") ? <b key={j} className="font-semibold">{part.slice(2, -2)}</b> : part))}</p>)}</>;
}

export function AssistantDock() {
  const small = usePathname() === "/dashboard/films"; // a form with full-width buttons: on phones the bubble must not sit on their words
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

  // Opened from elsewhere (the menu's "Need help?"), optionally with a question to ask straight away.
  const pendingAsk = useRef<string>("");
  const [asks, setAsks] = useState(0); // bumps so a question still goes through when the chat is already open
  useEffect(() => {
    const onHelp = (e: Event) => { pendingAsk.current = ((e as CustomEvent<{ text?: string }>).detail?.text ?? "").trim(); setOpen(true); setAsks((n) => n + 1); };
    window.addEventListener("kn-help", onHelp);
    return () => window.removeEventListener("kn-help", onHelp);
  }, []);
  const history = (): Turn[] => msgs.flatMap((m) => (m.role === "user" || m.role === "assistant" ? [{ role: m.role, text: m.text }] : []));
  const send = (raw?: string) => {
    const t = (raw ?? text).trim();
    if (!t || thinking) return;
    setText(""); setError(null);
    const sent = photos;
    setMsgs((m) => [...m, { id: seq++, role: "user", text: t, photos: sent.length ? sent : undefined }]);
    startThink(async () => {
      const r = await assistantSend({ text: t, history: history(), photos: photos.length, hasPoster: !!poster, path: window.location.pathname });
      if (!r.ok) { setError(r.error); return; }
      setMsgs((m) => [...m, { id: seq++, role: "assistant", text: r.reply, action: r.action, state: r.action ? "pending" : undefined, go: r.go, tour: r.tour }]);
    });
  };
  useEffect(() => {
    if (!open || !loaded || !pendingAsk.current) return;
    const t = pendingAsk.current; pendingAsk.current = "";
    const h = setTimeout(() => send(t), 250);
    return () => clearTimeout(h);
  }, [open, loaded, asks]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = (id: number, a: Action) => {
    setMsgs((m) => m.map((x) => (x.id === id && x.role === "assistant" ? { ...x, state: "done" } : x)));
    startRun(async () => {
      const r = await assistantRun(a, { photoIds: photos, poster: poster ?? undefined });
      if (r.ok && r.kind === "posters" && r.items[0]) setPoster({ id: r.items[0].id });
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
        <button onClick={() => setOpen(true)} aria-label="Need help? Ask Knotfy" className={`kn-help ${small ? "pr-1.5 lg:pr-4" : "pr-4"} fixed bottom-[calc(78px+env(safe-area-inset-bottom))] right-4 z-50 flex h-12 items-center gap-2.5 rounded-full border border-black/[.06] bg-white pl-1.5 lg:bg-white/80 text-[14.5px] font-semibold tracking-[-0.01em] text-[#1d1d1f] shadow-[0_10px_30px_-10px_rgba(0,0,0,.28),0_1px_2px_rgba(0,0,0,.06)] backdrop-blur-2xl backdrop-saturate-150 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-12px_rgba(0,0,0,.32)] lg:bottom-6 lg:right-6`}>
          <Orb size={36} /> <span className={small ? "hidden lg:inline" : ""}>Need help?</span>
        </button>
      )}
      {open && (
        <div role="dialog" aria-label="Knotfy Assistant" className="fixed inset-0 z-[60] flex flex-col bg-[#f5f5f7] lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[min(740px,calc(100dvh-48px))] lg:w-[430px] lg:overflow-hidden lg:rounded-[30px] lg:bg-[#f5f5f7] lg:shadow-[0_0_0_1px_rgba(0,0,0,.06),0_40px_100px_-30px_rgba(0,0,0,.45)] lg:backdrop-blur-2xl">
          <header className="flex items-center gap-3 px-5 pb-3 pt-[calc(14px+env(safe-area-inset-top))] lg:pt-4">
            <Orb size={34} thinking={busy} />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold leading-tight tracking-[-0.02em] text-[#1d1d1f]">Knotfy</p>
              <p className="text-[12.5px] leading-tight text-[#86868b]">{busy ? <span className="kn-shimmer font-medium">{running ? "Working on it" : "Thinking"}</span> : "Here to help · always free"}</p>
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
                <p className="mt-5 text-[24px] font-semibold leading-tight tracking-[-0.035em] text-[#1d1d1f]">Hi! How can I help?</p>
                <p className="mt-2 max-w-[300px] text-[14.5px] leading-relaxed text-[#6e6e73]">Ask me anything in your own words, even Pidgin. I&apos;ll explain it simply and take you to exactly where to tap.</p>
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
                  {(m.go || m.tour) && (
                    <div className="flex flex-wrap gap-2">
                      {m.tour && m.tour in TOURS && <button type="button" onClick={() => { setOpen(false); startTour(m.tour as TourKey); }} className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-[#0b1a12] px-4 text-[14px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(0,0,0,.6)]"><span className="h-2 w-2 rounded-full bg-[#5ee39a]" />Show me step by step</button>}
                      {m.go && <GoButton go={m.go} onGo={() => { if (window.innerWidth < 1024) setOpen(false); }} />}
                    </div>
                  )}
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
            ) : <ResultView key={m.id} r={m.result} onPick={(id) => setPoster({ id })} onGo={() => { if (window.innerWidth < 1024) setOpen(false); }} />)}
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

function ResultView({ r, onPick, onGo }: { r: RunResult; onPick: (id: string) => void; onGo: () => void }) {
  const [sel, setSel] = useState(0);
  if (!r.ok) return <p className="ml-[34px] rounded-[18px] bg-[#fff4e5] px-4 py-3 text-[13.5px] text-[#9a5b00]">{r.error}{r.upgrade ? <> <Link href="/dashboard/billing" className="font-medium underline">See plans</Link></> : null}</p>;
  if (r.kind === "text") return (
    <div className="ml-[34px] text-[15px] leading-[1.55] tracking-[-0.01em] text-[#1d1d1f]">
      <p>{r.text}</p>
      {r.go && <GoButton go={r.go} onGo={onGo} />}
      {r.copy && <div className="mt-3 rounded-[18px] border border-black/[.06] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]"><p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[#1d1d1f]">{r.copy}</p><div className="mt-3"><CopyButton text={r.copy} /></div></div>}
    </div>
  );
  // Signature posters: tap one to work on it (changes apply to the one shown big).
  const cur = r.items[Math.min(sel, r.items.length - 1)];
  return (
    <div className="ml-[34px]">
      <p className="text-[15px] leading-[1.55] tracking-[-0.01em] text-[#1d1d1f]">{r.text}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {cur && <img src={cur.image} alt="Your poster" className="mt-2.5 w-full rounded-[16px] shadow-[0_0_0_1px_rgba(0,0,0,.06)]" />}
      {r.items.length > 1 && (
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {r.items.map((it, i) => (
            <button key={it.id} onClick={() => { setSel(i); onPick(it.id); }} className={`overflow-hidden rounded-[10px] ${i === sel ? "shadow-[0_0_0_2px_#0f1a14]" : "shadow-[0_0_0_1px_rgba(0,0,0,.08)]"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.image} alt={`Option ${i + 1}`} className="aspect-[4/5] w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <div className="mt-2.5 flex gap-2">
        {cur && <a href={`${cur.image}?download=1`} className="grid h-10 flex-1 place-items-center rounded-full bg-[#1d1d1f] text-[14px] font-semibold text-white">Download</a>}
        <Link href="/dashboard/studio?tab=poster" className="grid h-10 flex-1 place-items-center rounded-full bg-black/[.05] text-[14px] font-medium text-[#1d1d1f] hover:bg-black/[.08]">Open in Studio</Link>
      </div>
      {r.caption && <div className="mt-3 rounded-[18px] border border-black/[.06] bg-white p-4"><p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#1d1d1f]">{r.caption}</p><div className="mt-2"><CopyButton text={r.caption} /></div></div>}
    </div>
  );
}

const Plus = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>;
const Arrow = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>;
const Dots = () => <span className="inline-flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" style={{ animationDelay: `${i * 120}ms` }} />)}</span>;
