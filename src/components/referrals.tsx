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

/**
 * Share with a poster: on phones the share sheet opens with the poster and the message (WhatsApp,
 * Instagram, Status…). Where a browser can't share files, the poster downloads and WhatsApp opens
 * with the message, ready to attach it.
 */
export function SharePoster({ code, pitch }: { code: string; pitch: string }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const src = `/api/refer/poster/${code}`;
  const share = async () => {
    setBusy(true); setNote(null);
    try {
      const blob = await fetch(src).then((r) => r.blob());
      const file = new File([blob], `knotfy-invite-${code}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: pitch }); return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setNote("Poster saved. WhatsApp is opening with your message: attach the poster there.");
      window.open(`https://wa.me/?text=${encodeURIComponent(pitch)}`, "_blank", "noopener");
    } catch (e) { if ((e as Error)?.name !== "AbortError") setNote("Couldn't share. Use Download instead."); }
    finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Your Knotfy invite poster" className="w-full max-w-[220px] rounded-[18px] shadow-[0_14px_40px_-16px_rgba(0,0,0,.5)]" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">Share with a poster</p>
        <p className="mt-1 text-[13px] text-muted">Your own invite poster with your name and a QR code of your link. It stands out on WhatsApp Status and Instagram.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={share} disabled={busy} className="h-10 rounded-full bg-ink px-4 text-[13.5px] font-semibold text-white disabled:opacity-50">{busy ? "Getting it ready…" : "Share poster"}</button>
          <a href={`${src}?download=1`} className="inline-flex h-10 items-center rounded-full bg-black/[.05] px-4 text-[13.5px] font-medium">Download</a>
        </div>
        {note && <p className="mt-2 text-[12.5px] text-muted">{note}</p>}
      </div>
    </div>
  );
}
