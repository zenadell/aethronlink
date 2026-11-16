"use client";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { logSale, type FormState } from "@/app/dashboard/actions";
import { Button, Label, inputCls } from "./ui";

export type ChannelOpt = { value: string; label: string };
const REF_RE = /\b([A-Z0-9]{1,6}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4})\b/;

export function LogSaleButton({ channels, currencySymbol, className = "", label = "Log a sale", variant = "signal" }: { channels: ChannelOpt[]; currencySymbol: string; className?: string; label?: string; variant?: "signal" | "primary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant={variant} className={className} onClick={() => setOpen(true)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        {label}
      </Button>
      {open && createPortal(<LogSaleDialog channels={channels} currencySymbol={currencySymbol} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function LogSaleDialog({ channels, currencySymbol, onClose }: { channels: ChannelOpt[]; currencySymbol: string; onClose: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(logSale, undefined);
  const [text, setText] = useState("");
  const ref = useMemo(() => text.toUpperCase().match(REF_RE)?.[1] ?? null, [text]);
  const first = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { first.current?.focus(); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal aria-labelledby="ls-title" onClick={(e) => e.stopPropagation()}
        className="rise w-full max-w-md rounded-t-[30px] bg-white p-5 shadow-[0_0_0_1px_rgba(0,0,0,.05),0_40px_100px_-20px_rgba(0,0,0,.35)] sm:rounded-[28px] sm:p-6">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line sm:hidden" />
        <div className="flex items-start justify-between">
          <div>
            <h2 id="ls-title" className="font-display text-xl font-semibold">Log a sale</h2>
            <p className="mt-1 text-sm text-muted">Paste the buyer&apos;s first message. We&apos;ll find the ref and credit the right channel.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="-mr-1 -mt-1 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-sunken">✕</button>
        </div>

        {state?.ok ? (
          <div className="mt-6 rounded-2xl bg-brand-soft p-5 text-center">
            <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-brand text-white shadow-[0_10px_24px_-8px_rgba(10,159,92,.6)]">✓</div>
            <p className="mt-3 font-medium text-brand-ink">{state.ok}</p>
            <div className="mt-5 flex justify-center gap-2">
              <Button variant="secondary" onClick={() => location.reload()}>Log another</Button>
              <Button onClick={onClose}>Done</Button>
            </div>
          </div>
        ) : (
          <form action={action} className="mt-5 space-y-4">
            <div>
              <Label htmlFor="ref" hint={ref ? <span className="font-medium text-brand">Found {ref}</span> : "e.g. IG-K7Q2"}>Buyer&apos;s message or ref code</Label>
              <textarea ref={first} id="ref" name="ref" rows={3} defaultValue={state?.fields?.ref} onChange={(e) => setText(e.target.value)}
                placeholder={"Hi, I want the black bag size M\n\n(ref IG-K7Q2)"}
                className={`${inputCls} h-auto resize-none py-2.5 font-mono text-[13px]`} />
            </div>
            {!ref && (
              <div>
                <Label htmlFor="channel" hint="only if there's no ref">Where did this buyer come from?</Label>
                <select id="channel" name="channel" className={inputCls} defaultValue="">
                  <option value="">Choose a channel…</option>
                  {channels.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            )}
            <div>
              <Label htmlFor="amount">Amount paid</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">{currencySymbol}</span>
                <input id="amount" name="amount" inputMode="decimal" required defaultValue={state?.fields?.amount} placeholder="25,000" className={`${inputCls} pl-9 tabular`} />
              </div>
            </div>
            <div>
              <Label htmlFor="note" hint="optional">Note</Label>
              <input id="note" name="note" placeholder="2 bags, delivered to Lekki" className={inputCls} />
            </div>
            {state?.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Saving…" : "Log sale"}</Button>
          </form>
        )}
      </div>
    </div>
  );
}
