"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { requestPayout, savePayoutDetails } from "@/app/dashboard/referrals/actions";
import { inputCls } from "./ui";

export function PayoutForm({ initial }: { initial: { bank: string; account: string; name: string; note: string } }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form className="mt-3 grid gap-2.5 sm:grid-cols-2" action={(fd) => start(async () => { const r = await savePayoutDetails(fd); setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error }); if (r.ok) router.refresh(); })}>
      <label className="text-[12px] text-muted">Bank or provider<input name="bank" defaultValue={initial.bank} placeholder="e.g. GTBank, Chase, M-Pesa" className={`${inputCls} mt-1`} /></label>
      <label className="text-[12px] text-muted">Account number<input name="account" defaultValue={initial.account} inputMode="text" autoComplete="off" className={`${inputCls} mt-1`} /></label>
      <label className="text-[12px] text-muted">Account name<input name="name" defaultValue={initial.name} className={`${inputCls} mt-1`} /></label>
      <label className="text-[12px] text-muted">Anything else (optional)<input name="note" defaultValue={initial.note} placeholder="IBAN, routing or sort code, country" className={`${inputCls} mt-1`} /></label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={busy} className="h-11 rounded-full bg-ink px-5 text-[14px] font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
        {msg && <span className={`text-[13px] ${msg.ok ? "text-brand" : "text-warn"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}

export function RequestPayout({ currency, ready, min, readyLabel, minLabel, hasDetails }: { currency: string; ready: number; min: number; readyLabel: string; minLabel: string; hasDetails: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const can = ready >= min && hasDetails;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={!can || busy} onClick={() => start(async () => { const r = await requestPayout(currency); setMsg(r.ok ? { ok: true, text: "Asked. We'll send it soon." } : { ok: false, text: r.error }); if (r.ok) router.refresh(); })}
        className="h-10 rounded-full bg-brand px-4 text-[13.5px] font-semibold text-white disabled:bg-black/10 disabled:text-muted">{busy ? "Asking…" : `Get my ${readyLabel}`}</button>
      {!msg && <span className="text-[12.5px] text-muted">{!hasDetails ? "Add where to send it below first." : ready < min ? `You can ask from ${minLabel}.` : ""}</span>}
      {msg && <span className={`text-[12.5px] ${msg.ok ? "text-brand" : "text-warn"}`}>{msg.text}</span>}
    </div>
  );
}
