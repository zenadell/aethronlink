"use client";
import { useRef, useState, useTransition, useEffect } from "react";
import Link from "next/link";
import { askAdmin } from "@/app/admin/actions";

type R = Awaited<ReturnType<typeof askAdmin>>;
type Msg = { q: string; r?: R };
const SUGGEST = ["How are we doing this month?", "Where did signups come from in the last 7 days?", "Which cities are our users in?", "Who is about to churn this week?", "Who are our most active sellers?", "How much did we make from Boosts?"];
const Spark = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>;

export function Assistant({ aiOn }: { aiOn: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs]);

  function ask(q: string) {
    if (!q.trim() || busy) return;
    const history = msgs.filter((m) => m.r).map((m) => ({ q: m.q, a: m.r!.answer }));
    setMsgs((m) => [...m, { q }]); setText("");
    start(async () => { const r = await askAdmin(q, history); setMsgs((m) => m.map((x, i) => (i === m.length - 1 ? { ...x, r } : x))); });
  }

  return (
    <div className="glass-card flex min-h-[70dvh] flex-col overflow-hidden rounded-[28px]">
      <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-7">
        {!msgs.length && (
          <div className="mx-auto max-w-xl py-10 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#9c87ff] via-[#6a4dff] to-[#0a84ff] text-white shadow-[0_14px_30px_-12px_rgba(106,77,255,.7)]"><Spark /></div>
            <h2 className="mt-4 text-[24px] font-semibold tracking-[-0.03em]">Ask anything about the business</h2>
            <p className="mt-2 text-[14px] text-muted">Answers come from live data through read-only lookups. It can&apos;t change anything.{!aiOn && " AI isn't configured, so you'll get the raw numbers."}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">{SUGGEST.map((s) => <button key={s} onClick={() => ask(s)} className="rounded-full bg-white px-3.5 py-2 text-[13px] text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.08)] hover:text-ink">{s}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className="space-y-3">
            <div className="ml-auto w-fit max-w-[80%] rounded-[18px] rounded-br-[6px] bg-ink px-4 py-2.5 text-[14.5px] text-white">{m.q}</div>
            {!m.r ? (
              <div className="flex items-center gap-2 text-[13px] text-muted"><span className="h-4 w-4 animate-spin rounded-full border-2 border-violet/30 border-t-violet" />Looking at the data…</div>
            ) : (
              <div className="max-w-[92%] space-y-3">
                <div className="rounded-[18px] rounded-bl-[6px] bg-white px-4 py-3 text-[14.5px] leading-relaxed text-ink shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
                  <p className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-violet"><Spark /> {m.r.by === "ai" ? "AI answer" : "From the data"}</p>
                  {m.r.answer}
                  {m.r.actions.length > 0 && <ul className="mt-3 space-y-1 border-t border-line pt-3 text-[13.5px] text-ink-2">{m.r.actions.map((a) => <li key={a}>→ {a}</li>)}</ul>}
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {m.r.blocks.map((b) => (
                    <div key={b.title} className="rounded-[16px] bg-white/80 p-3.5 shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
                      <p className="mb-2 text-[12.5px] font-semibold text-muted">{b.title}</p>
                      <ul className="divide-y divide-line text-[13px]">
                        {b.rows.slice(0, 12).map((r, j) => {
                          const href = b.link?.[j];
                          return <li key={j} className="flex justify-between gap-3 py-1.5"><span className="truncate">{href ? <Link href={`/admin/users/${href}`} className="text-brand hover:underline">{r[0]}</Link> : r[0]}</span><b className="shrink-0 tabular">{r[1]}</b></li>;
                        })}
                        {!b.rows.length && <li className="py-2 text-muted">Nothing found.</li>}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="border-t border-line bg-white/60 p-3 backdrop-blur">
        <div className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-[0_0_0_1px_rgba(0,0,0,.08)]">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. How many TikTok signups paid this month?" aria-label="Ask the assistant" className="h-10 min-w-0 flex-1 bg-transparent text-[14.5px] outline-none" />
          <button disabled={busy || !text.trim()} className="h-10 rounded-full bg-gradient-to-b from-[#9c87ff] to-[#6a4dff] px-5 text-[14px] font-semibold text-white disabled:opacity-40">Ask</button>
        </div>
      </form>
    </div>
  );
}
