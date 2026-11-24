"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addKey, moveKeyUp, removeKey, setPlanner, testKeys, toggleKey, wakeKey } from "@/app/admin/ai-keys/actions";

type K = { id: string; label: string; last4: string; active: boolean; resting: boolean; restMins: number; lastError: string; lastOk: string | null; uses: number };
const ago = (iso: string | null) => { if (!iso) return "never"; const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

/** Add, order, pause, wake, remove and test Gemini keys. */
export function KeysPanel({ keys, envLast4 }: { keys: K[]; envLast4: string | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [key, setKey] = useState("");
  const [label, setLabel] = useState("");
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });

  return (
    <>
      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold">Gemini keys</h2>
          <button type="button" disabled={busy} onClick={() => start(async () => { setMsg(null); setMsg(await testKeys()); router.refresh(); })} className="h-10 rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white disabled:opacity-50">{busy ? "Testing…" : "Test keys"}</button>
        </div>
        {msg && <p className={`mt-3 rounded-2xl px-4 py-3 text-[13.5px] ${msg.ok ? "bg-brand-soft text-brand" : "bg-warn-soft text-warn"}`}>{msg.text}</p>}
        <ul className="mt-4 space-y-2">
          {keys.map((k, i) => (
            <li key={k.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3.5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${!k.active ? "bg-[#c9c9c4]" : k.resting ? "bg-warn" : "bg-brand"}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium">{i + 1}. {k.label} <span className="font-mono text-[12.5px] text-muted">····{k.last4}</span></p>
                <p className="truncate text-[12px] text-muted">
                  {!k.active ? "Paused" : k.resting ? `Resting ${k.restMins} min (${k.lastError.slice(0, 80) || "out of credit or limit"})` : `Ready · last worked ${ago(k.lastOk)} · used ${k.uses}×`}
                </p>
              </div>
              <div className="flex gap-1.5">
                {i > 0 && <button type="button" onClick={() => run(() => moveKeyUp(k.id))} aria-label={`Move ${k.label} up`} className="h-8 rounded-full bg-black/[.05] px-3 text-[12.5px]">↑</button>}
                {k.resting && <button type="button" onClick={() => run(() => wakeKey(k.id))} className="h-8 rounded-full bg-black/[.05] px-3 text-[12.5px] font-medium">Try again now</button>}
                <button type="button" onClick={() => run(() => toggleKey(k.id))} className="h-8 rounded-full bg-black/[.05] px-3 text-[12.5px] font-medium">{k.active ? "Pause" : "Use"}</button>
                <button type="button" onClick={() => { if (confirm(`Remove “${k.label}”? You can add it again later.`)) run(() => removeKey(k.id)); }} className="h-8 rounded-full px-3 text-[12.5px] font-medium text-danger">Remove</button>
              </div>
            </li>
          ))}
          <li className="flex items-center gap-3 rounded-2xl bg-[#f6f6f3] p-3.5">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${envLast4 ? "bg-brand/60" : "bg-[#c9c9c4]"}`} />
            <p className="text-[13px] text-ink-2">{envLast4 ? <>Last fallback: the key in Vercel&apos;s settings <span className="font-mono text-muted">····{envLast4}</span></> : "No key in Vercel's settings (that's fine if you add keys here)."}</p>
          </li>
        </ul>
      </section>

      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Add a key</h2>
        <p className="mt-1 text-[13px] text-muted">From <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-medium text-brand underline">Google AI Studio → API keys</a>. Add as many as you like: free ones for testing, paid ones for real use.</p>
        <form onSubmit={(e) => { e.preventDefault(); start(async () => { const fd = new FormData(); fd.set("key", key); fd.set("label", label); const r = await addKey(fd); if (!r.ok) { setMsg({ ok: false, text: r.error ?? "Couldn't add that key." }); return; } setKey(""); setLabel(""); setMsg({ ok: true, text: "Key added. Press Test keys to check it." }); router.refresh(); }); }} className="mt-4 grid gap-2.5 sm:grid-cols-[180px_minmax(0,1fr)_auto]">
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Name, e.g. Free key 1" aria-label="Key name" className="h-12 rounded-2xl bg-[#f5f5f2] px-4 text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
          <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste the API key" aria-label="API key" autoComplete="off" spellCheck={false} className="h-12 rounded-2xl bg-[#f5f5f2] px-4 font-mono text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
          <button disabled={busy || !key.trim()} className="h-12 rounded-full bg-brand px-5 text-[14px] font-semibold text-white disabled:opacity-50">Add key</button>
        </form>
      </section>
    </>
  );
}

/** GPT or Gemini for reading the design, planning and the quality check. */
export function PlannerSwitch({ planner, openai }: { planner: "gpt" | "gemini"; openai: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const opts = [
    { v: "gpt" as const, name: "GPT (OpenAI)", hint: openai ? "Uses the OpenAI key in Vercel. Reliable; no daily limits." : "No OpenAI key in Vercel." },
    { v: "gemini" as const, name: "Gemini", hint: "Uses the Gemini keys below. Free keys are slow and limited." },
  ];
  return (
    <section className="glass-card rounded-[26px] p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold">Poster engine brain</h2>
      <p className="mt-1 text-[13px] text-muted">The AI that reads the design, plans the changes and checks the result. Painting always uses GPT Image.</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {opts.map((o) => (
          <button key={o.v} type="button" disabled={busy} onClick={() => start(async () => { await setPlanner(o.v); router.refresh(); })}
            className={`rounded-2xl p-4 text-left transition ${planner === o.v ? "bg-ink text-white" : "bg-[#f5f5f2] text-ink-2 hover:bg-[#efefea]"}`}>
            <span className="block text-[14.5px] font-semibold">{planner === o.v ? "● " : ""}{o.name}</span>
            <span className={`mt-0.5 block text-[12.5px] ${planner === o.v ? "text-white/70" : "text-muted"}`}>{o.hint}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
