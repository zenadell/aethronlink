"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { aiSignatureEdit, aiSignatureMake, aiSignatureThree } from "@/app/dashboard/ai-actions";
import { CopyButton } from "../copy";
import { inputCls } from "../ui";
import { StatusSheet } from "../status-sheet";
import { ShareImage } from "../share-image";

const CHIPS = ["Make it ocean blue", "Make it gold", "Use my second photo", "Say free delivery in Lagos"];
type Item = { id: string; image: string };

/**
 * Signature posters: made as soon as this appears (the seller pressed the button), one design they
 * picked or three for them to choose from, then changed by asking. 1 poster credit to make (one or
 * three), 1 per change. The paper-plane sheet shows while it works.
 */
export function SignatureResult({ form, mode, creditsLeft, onCredits, onDone }: { form: FormData; mode: "one" | "three"; creditsLeft: number; onCredits: (n: number) => void; onDone?: (image: string) => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [sel, setSel] = useState(0);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<{ text: string; upgrade?: boolean } | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [ask, setAsk] = useState("");
  const [busy, start] = useTransition();
  const [sheet, setSheet] = useState<"working" | "success" | "error" | null>(null);
  const [editing, setEditing] = useState(false);
  const started = useRef(false);
  const cur = items[Math.min(sel, items.length - 1)];

  const make = () => { setError(null); setEditing(false); setSheet("working"); start(async () => {
    if (mode === "three") {
      const r = await aiSignatureThree(form);
      if (!r.ok) { setError({ text: r.error, upgrade: r.upgrade }); setSheet("error"); return; }
      setItems(r.items); setCaption(r.caption); setSel(0); onCredits(r.creditsLeft);
    } else {
      const r = await aiSignatureMake(form);
      if (!r.ok) { setError({ text: r.error, upgrade: r.upgrade }); setSheet("error"); return; }
      setItems([{ id: r.id, image: r.image }]); onCredits(r.creditsLeft);
    }
    setSheet("success");
  }); };
  const edit = (request: string) => { if (!cur || !request.trim()) return; setError(null); setEditing(true); setSheet("working"); start(async () => {
    const r = await aiSignatureEdit({ id: cur.id, request });
    if (!r.ok) { setError({ text: r.error, upgrade: r.upgrade }); setSheet("error"); return; }
    setItems((xs) => xs.map((x, i) => (i === sel ? { id: r.id, image: r.image } : x))); setAsk(""); setReply(r.reply ?? null); onCredits(r.creditsLeft); setSheet(null);
  }); };
  useEffect(() => { if (!started.current) { started.current = true; make(); } });
  // Tell the Studio when the first poster is in (Starter sees the Pro offer after closing this sheet).
  const told = useRef(false);
  useEffect(() => { if (items[0] && sheet === null && !told.current) { told.current = true; onDone?.(items[0].image); } }, [items, sheet, onDone]);

  return (
    <div className="space-y-4">
      <StatusSheet open={!!sheet} state={sheet ?? "working"} onClose={() => setSheet(null)}
        title={sheet === "working" ? (editing ? "Making your change…" : mode === "three" ? "Designing your posters…" : "Designing your poster…") : sheet === "error" ? "There is a problem" : mode === "three" ? "Your posters are ready" : "Your poster is ready"}
        body={sheet === "working" ? "Writing your words and drawing the designs. Just a few seconds." : sheet === "error" ? error?.text : mode === "three" ? "Pick the one you like, download it, or tell the agent what to change." : "Download it, or tell the agent what to change."}
        actions={sheet === "error" ? [{ label: "Close" }, ...(items.length ? [] : [{ label: "Try again", primary: true, onClick: () => { setSheet(null); make(); } }])] : [{ label: mode === "three" ? "See my posters" : "See my poster", primary: true }]} />
      {items.length > 1 && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {items.map((it, i) => (
            <button key={it.id} type="button" onClick={() => { setSel(i); setReply(null); }} className={`overflow-hidden rounded-[16px] bg-white p-1 transition ${i === sel ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-[0_0_0_1px_rgba(17,24,20,.08)] hover:shadow-[0_0_0_1px_rgba(17,24,20,.2)]"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.image} alt={`Poster option ${i + 1}`} className="aspect-[4/5] w-full rounded-[12px] object-cover" />
            </button>
          ))}
        </div>
      )}
      <div className="glass-card rounded-[26px] p-4 sm:p-5">
        {cur ? (
          <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cur.image} alt="Your poster" className={`w-full rounded-[18px] bg-black/5 ${busy ? "opacity-60" : ""}`} />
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
              <div className="flex flex-wrap gap-2">
                <ShareImage src={cur.image} filename="knotfy-poster.png" label="Share poster" className="h-11 flex-1 rounded-full bg-brand text-[14px] font-semibold text-white disabled:opacity-60" />
                <a href={`${cur.image}?download=1`} className="grid h-11 flex-1 place-items-center rounded-full bg-black/[.06] text-[14px] font-semibold text-ink">Download</a>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid min-h-[200px] place-items-center text-center">
            {error ? <p className="text-[13.5px] text-warn">{error.text} {error.upgrade && <Link href="/dashboard/billing" className="font-medium underline">See plans</Link>}</p> : <p className="text-[13.5px] text-muted">Designing…</p>}
          </div>
        )}
      </div>
      {caption && (
        <div className="glass-card rounded-[22px] p-4">
          <p className="text-[13px] font-semibold">Caption to post with it</p>
          <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-ink-2">{caption}</p>
          <div className="mt-2.5"><CopyButton text={caption} /></div>
        </div>
      )}
    </div>
  );
}
