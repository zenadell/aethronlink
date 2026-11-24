"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { aiSignatureEdit, aiSignatureMake } from "@/app/dashboard/ai-actions";
import { inputCls } from "../ui";
import { StatusSheet } from "../status-sheet";

const CHIPS = ["Make it gold", "Use my second photo", "Say free delivery in Lagos", "Make it pink"];

/**
 * A Signature poster: made as soon as it appears (the seller pressed Make my poster), then changed
 * by asking. Each make or change is 1 poster credit. The paper-plane sheet shows while it works.
 */
export function SignatureResult({ form, creditsLeft, onCredits }: { form: FormData; creditsLeft: number; onCredits: (n: number) => void }) {
  const [res, setRes] = useState<{ id: string; image: string } | null>(null);
  const [error, setError] = useState<{ text: string; upgrade?: boolean } | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [ask, setAsk] = useState("");
  const [busy, start] = useTransition();
  const [sheet, setSheet] = useState<"working" | "success" | "error" | null>(null);
  const [label, setLabel] = useState("Designing your poster…");
  const started = useRef(false);

  const make = () => { setError(null); setLabel("Designing your poster…"); setSheet("working"); start(async () => {
    const r = await aiSignatureMake(form);
    if (!r.ok) { setError({ text: r.error, upgrade: r.upgrade }); setSheet("error"); return; }
    setRes({ id: r.id, image: r.image }); onCredits(r.creditsLeft); setSheet("success");
  }); };
  const edit = (request: string) => { if (!res || !request.trim()) return; setError(null); setLabel("Making your change…"); setSheet("working"); start(async () => {
    const r = await aiSignatureEdit({ id: res.id, request });
    if (!r.ok) { setError({ text: r.error, upgrade: r.upgrade }); setSheet("error"); return; }
    setRes({ id: r.id, image: r.image }); setAsk(""); setReply(r.reply ?? null); onCredits(r.creditsLeft); setSheet(null);
  }); };
  useEffect(() => { if (!started.current) { started.current = true; make(); } });

  return (
    <div className="glass-card rounded-[26px] p-4 sm:p-5">
      <StatusSheet open={!!sheet} state={sheet ?? "working"} onClose={() => setSheet(null)}
        title={sheet === "working" ? label : sheet === "error" ? "There is a problem" : "Your poster is ready"}
        body={sheet === "working" ? "Writing your words and drawing the design. Just a few seconds." : sheet === "error" ? error?.text : "Download it, or tell the agent what to change."}
        actions={sheet === "error" ? [{ label: "Close" }, { label: "Try again", primary: true, onClick: () => { setSheet(null); if (res) return; make(); } }] : [{ label: "See my poster", primary: true }]} />
      {res ? (
        <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={res.image} alt="Your poster" className={`w-full rounded-[18px] bg-black/5 ${busy ? "opacity-60" : ""}`} />
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2"><p className="text-[14px] font-semibold">Change anything</p><span className="text-[11.5px] text-muted">1 credit · {creditsLeft} left</span></div>
            {reply && <p className="rounded-2xl bg-[#f6f6f3] px-3 py-2 text-[13px] text-ink-2">{reply}</p>}
            <div className="flex flex-wrap gap-1.5">
              {CHIPS.map((c) => <button key={c} type="button" disabled={busy} onClick={() => edit(c)} className="rounded-full bg-[#f1edff] px-3 py-1.5 text-[12.5px] text-[#5a3fe0] disabled:opacity-50">{c}</button>)}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); edit(ask); }} className="flex gap-2">
              <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="e.g. say 'free delivery'" aria-label="Ask for a change" className={`${inputCls} min-w-0 flex-1`} />
              <button disabled={busy || !ask.trim()} className="h-12 shrink-0 rounded-full bg-ink px-4 text-[14px] font-medium text-white disabled:opacity-40">Send</button>
            </form>
            <a href={`${res.image}?download=1`} className="grid h-11 place-items-center rounded-full bg-brand text-[14px] font-semibold text-white">Download poster</a>
          </div>
        </div>
      ) : (
        <div className="grid min-h-[200px] place-items-center text-center">
          {error ? <p className="text-[13.5px] text-warn">{error.text} {error.upgrade && <Link href="/dashboard/billing" className="font-medium underline">See plans</Link>}</p> : <p className="text-[13.5px] text-muted">Designing your poster…</p>}
        </div>
      )}
    </div>
  );
}
