"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteAsk } from "@/app/(site)/help-actions";
import { Orb } from "../assistant/orb";

type Msg = { id: number; role: "user" | "assistant"; text: string; go?: { label: string; href: string } | null };
const SUGGEST = ["How does Knotfy work?", "How much does it cost?", "Is it hard to set up?", "Will buyers find me on Google?"];
let seq = 1;

/** "Questions?" on every public page: a simple chat for visitors, in their own words. */
export function SiteHelper() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  if (path.startsWith("/p/")) return null;
  const send = (raw?: string) => {
    const t = (raw ?? text).trim();
    if (!t || busy) return;
    setText(""); setError(null);
    const history = msgs.map((m) => ({ role: m.role, text: m.text }));
    setMsgs((m) => [...m, { id: seq++, role: "user", text: t }]);
    start(async () => {
      const r = await siteAsk({ text: t, history }).catch(() => ({ ok: false as const, error: "Couldn't reach Knotfy. Check your internet and try again." }));
      if (!r.ok) { setError(r.error); return; }
      setMsgs((m) => [...m, { id: seq++, role: "assistant", text: r.reply, go: r.go }]);
    });
  };
  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Questions? Ask Knotfy" className="fixed bottom-[calc(16px+env(safe-area-inset-bottom))] right-4 z-50 flex h-12 items-center gap-2.5 rounded-full border border-black/[.06] bg-white/85 pl-1.5 pr-4 text-[14.5px] font-semibold tracking-[-0.01em] text-[#1d1d1f] shadow-[0_10px_30px_-10px_rgba(0,0,0,.28)] backdrop-blur-2xl lg:bottom-6 lg:right-6">
          <Orb size={36} /> Questions?
        </button>
      )}
      {open && (
        <div role="dialog" aria-label="Knotfy helper" className="fixed inset-0 z-[90] flex flex-col bg-[#f5f5f7] lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[min(640px,calc(100dvh-48px))] lg:w-[400px] lg:overflow-hidden lg:rounded-[28px] lg:shadow-[0_0_0_1px_rgba(0,0,0,.06),0_40px_100px_-30px_rgba(0,0,0,.45)]">
          <header className="flex items-center gap-3 px-5 pb-3 pt-[calc(14px+env(safe-area-inset-top))] lg:pt-4">
            <Orb size={34} thinking={busy} />
            <div className="min-w-0 flex-1"><p className="text-[16px] font-semibold leading-tight text-[#1d1d1f]">Knotfy</p><p className="text-[12.5px] text-[#86868b]">{busy ? "Thinking…" : "Ask anything, in your own words"}</p></div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full bg-black/[.06] text-[#6e6e73]">✕</button>
          </header>
          <div className="mx-5 h-px bg-black/[.06]" />
          <div ref={list} className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {!msgs.length && (
              <div className="flex flex-col items-center pt-6 text-center">
                <Orb size={56} />
                <p className="mt-4 text-[22px] font-semibold tracking-[-0.03em] text-[#1d1d1f]">Hi! Got a question?</p>
                <p className="mt-1.5 max-w-[280px] text-[14px] leading-relaxed text-[#6e6e73]">Ask me anything about selling with Knotfy. Pidgin is fine too.</p>
                <div className="mt-6 grid w-full grid-cols-2 gap-2">{SUGGEST.map((q) => <button key={q} onClick={() => send(q)} className="rounded-[16px] bg-white px-3 py-2.5 text-left text-[13.5px] leading-snug text-[#1d1d1f] shadow-[0_0_0_1px_rgba(0,0,0,.05)]">{q}</button>)}</div>
              </div>
            )}
            {msgs.map((m) => m.role === "user" ? (
              <div key={m.id} className="flex justify-end"><p className="max-w-[82%] rounded-[20px] bg-[#1d1d1f] px-4 py-2.5 text-[15px] leading-relaxed text-white">{m.text}</p></div>
            ) : (
              <div key={m.id} className="flex gap-2.5"><Orb size={24} className="mt-0.5" /><div className="min-w-0 flex-1 text-[15px] leading-[1.55] text-[#1d1d1f]">
                {m.text.split("\n").map((l, i) => <p key={i} className={i ? "mt-1.5" : ""}>{l}</p>)}
                {m.go && <Link href={m.go.href} onClick={() => setOpen(false)} className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-[#0a9f5c] px-4 text-[14px] font-semibold text-white">{m.go.label} <span aria-hidden>→</span></Link>}
              </div></div>
            ))}
            {error && <p className="rounded-[16px] bg-[#fff4e5] px-4 py-3 text-[13.5px] text-[#9a5b00]">{error}</p>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2 px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-1 lg:px-4 lg:pb-4">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question…" className="h-12 min-w-0 flex-1 rounded-full bg-white px-4 text-[16px] shadow-[0_0_0_1px_rgba(0,0,0,.06)] outline-none" />
            <button disabled={!text.trim() || busy} aria-label="Send" className="grid h-12 w-12 place-items-center rounded-full bg-[#1d1d1f] text-white disabled:bg-black/[.08] disabled:text-[#a1a1a6]">→</button>
          </form>
        </div>
      )}
    </>
  );
}
