"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

/**
 * One status sheet for the whole app: "working" (paper plane), "success" (badge + tick) and "error"
 * (warning). Slides up from the bottom on phones, sits in the middle on laptops, over a soft grey veil.
 */

export type SheetState = "working" | "success" | "error";
export type SheetAction = { label: string; href?: string; external?: boolean; onClick?: () => void; primary?: boolean };

function Plane() {
  return (
    <svg viewBox="0 0 120 96" className="kn-plane h-[92px] w-[116px]" aria-hidden>
      <g className="kn-trail" stroke="currentColor" strokeLinecap="round" strokeWidth="3.2">
        <path d="M16 58h18" className="text-brand/70" /><path d="M24 68h14" className="text-ink/80" /><path d="M30 78h12" className="text-brand/50" />
      </g>
      <g className="kn-plane-body">
        <path d="M44 52 108 18 70 80Z" fill="var(--brand)" />
        <path d="M44 52 108 18 60 58Z" fill="#33d08a" />
        <path d="M60 58 108 18 64 74Z" fill="#06703f" />
        <path d="M60 58 64 74 70 80Z" fill="#0b1a12" />
      </g>
    </svg>
  );
}

function Badge() {
  // A scalloped "verified" badge: 12 bumps around a circle.
  const bumps = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [48 + Math.cos(a) * 30, 48 + Math.sin(a) * 30]; });
  return (
    <svg viewBox="0 0 96 96" className="kn-pop h-[84px] w-[84px]" aria-hidden>
      <g transform="translate(3 4)" fill="#0b1a12">{bumps.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="12" />)}<circle cx="48" cy="48" r="31" /></g>
      <g fill="var(--brand)">{bumps.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="12" />)}<circle cx="48" cy="48" r="31" /></g>
      <path className="kn-tick" d="M34 49.5l9.5 9.5L63 39" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Warning() {
  return (
    <svg viewBox="0 0 96 88" className="kn-pop h-[78px] w-[86px]" aria-hidden>
      <defs><linearGradient id="kn-warn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd45c" /><stop offset="1" stopColor="#f5a524" /></linearGradient></defs>
      <path d="M41.5 9.5a7.5 7.5 0 0 1 13 0l35 61A7.5 7.5 0 0 1 83 82H13a7.5 7.5 0 0 1-6.5-11.5z" fill="#e08a00" transform="translate(0 3)" />
      <path d="M41.5 9.5a7.5 7.5 0 0 1 13 0l35 61A7.5 7.5 0 0 1 83 82H13a7.5 7.5 0 0 1-6.5-11.5z" fill="url(#kn-warn)" />
      <rect x="44" y="30" width="8" height="28" rx="4" fill="#5a3a00" /><circle cx="48" cy="68" r="4.6" fill="#5a3a00" />
    </svg>
  );
}

export function StatusSheet({ open, state, title, body, actions = [], onClose, icon }: { open: boolean; state: SheetState; title: string; body?: React.ReactNode; actions?: SheetAction[]; onClose: () => void; icon?: React.ReactNode }) {
  const [shown, setShown] = useState(open);
  useEffect(() => { if (open) setShown(true); }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && state !== "working") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, state, onClose]);
  if (!shown) return null;

  const btn = (a: SheetAction, i: number) => {
    const cls = `inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full px-5 text-[15px] font-semibold transition active:scale-[.98] ${a.primary ? "bg-ink text-white hover:bg-black" : "bg-black/[.06] text-ink hover:bg-black/[.09]"}`;
    if (a.href) return a.external
      ? <a key={i} href={a.href} target="_blank" rel="noreferrer" onClick={onClose} className={cls}>{a.label}<span aria-hidden>↗</span></a>
      : <Link key={i} href={a.href} onClick={onClose} className={cls}>{a.label}</Link>;
    return <button key={i} type="button" onClick={() => { a.onClick?.(); if (!a.onClick) onClose(); }} className={cls}>{a.label}</button>;
  };

  // Rendered at the top of the page, so no animated or scrolling parent can trap it.
  return createPortal(
    <div className={`fixed inset-0 z-[80] flex items-end justify-center sm:items-center ${open ? "" : "pointer-events-none"}`} role="dialog" aria-modal="true" aria-live="polite" aria-label={title}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={() => state !== "working" && onClose()}
        className={`absolute inset-0 cursor-default bg-[#7a7a7a]/40 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
      <div onTransitionEnd={() => { if (!open) setShown(false); }}
        className={`relative w-full max-w-[420px] rounded-t-[34px] bg-white px-6 pb-[max(28px,env(safe-area-inset-bottom))] pt-3 text-center shadow-[0_-10px_40px_-12px_rgba(0,0,0,.25)] transition-transform duration-[420ms] ease-[cubic-bezier(.2,.9,.25,1)] sm:rounded-[34px] sm:pb-7 sm:shadow-[0_30px_80px_-20px_rgba(0,0,0,.35)] ${open ? "translate-y-0 sm:scale-100" : "translate-y-full sm:translate-y-6 sm:scale-95 sm:opacity-0"}`}>
        <div className="mx-auto mb-6 h-[5px] w-10 rounded-full bg-black/[.12] sm:hidden" />
        {icon ? <div className="mx-auto max-w-[340px]">{icon}</div> : <div key={state} className="flex justify-center">{state === "working" ? <Plane /> : state === "success" ? <Badge /> : <Warning />}</div>}
        <p className="mt-5 text-[20px] font-semibold tracking-[-0.02em] text-ink">{title}</p>
        {body && <div className={`mx-auto mt-1.5 whitespace-pre-line text-[14px] leading-relaxed text-muted ${icon ? "max-w-[340px]" : "max-w-[300px]"}`}>{body}</div>}
        {state === "working" ? (
          <div className="mt-6 flex justify-center"><span className="inline-flex h-11 items-center gap-2.5 rounded-full bg-ink px-5 text-[14px] font-semibold text-white">Please wait<span className="kn-spin h-4 w-4 rounded-full border-2 border-white/30 border-t-white" /></span></div>
        ) : (
          <div className={`mt-6 flex gap-2.5 ${actions.length > 2 ? "flex-col [&>*]:flex-none" : ""}`}>{(actions.length ? actions : [{ label: "Close", primary: true }]).map(btn)}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Shows a sheet once when the page opens with a flag in the address (e.g. ?paid=1 after Paystack),
 * then removes the flag so a refresh doesn't show it again.
 */
export function UrlSheet({ param, state, title, body, actions, keepParam }: { param: string; state: SheetState; title: string; body?: React.ReactNode; actions?: SheetAction[]; keepParam?: boolean }) {
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !sp.has(param)) return;
    done.current = true;
    if (keepParam) {
      // The page still uses the flag (e.g. a welcome card), so remember the sheet was shown instead.
      const key = `kn-sheet:${location.pathname}:${param}`;
      try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* private mode: show it */ }
    } else {
      // Tidy the address without reloading the page (a reload would remove this sheet with the flag).
      const url = new URL(location.href);
      url.searchParams.delete(param);
      history.replaceState(history.state, "", url);
    }
    setTimeout(() => setOpen(true), 250);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <StatusSheet open={open} state={state} title={title} body={body} actions={actions} onClose={() => setOpen(false)} />;
}
