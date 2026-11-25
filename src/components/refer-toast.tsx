"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";

const KEY = "kn-refer-toast";
type S = { last: number; closes: number; done: boolean };
const read = (): S => { try { return { last: 0, closes: 0, done: false, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { last: 0, closes: 0, done: true }; } };
const write = (s: S) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

/**
 * A small floating note at the top of the dashboard: "Get paid for every seller you invite".
 * Gentle on purpose: only after 45 seconds in the dashboard, at most once every 3 days, it hides by
 * itself after 12 seconds, never on the Refer & earn page or right after an offer pop-up, and it
 * stops for good once the seller taps it or closes it 3 times.
 */
export function ReferToast({ text }: { text: string }) {
  const path = usePathname();
  const [show, setShow] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (path.startsWith("/dashboard/referrals")) return;
    const s = read();
    if (s.done || s.closes >= 3 || Date.now() - s.last < 3 * 864e5) return;
    const t = setTimeout(() => {
      try { if (Date.now() - Number(localStorage.getItem("kn-promo:last") || 0) < 5 * 60e3) return; } catch {}
      if (document.querySelector('[role="dialog"][aria-modal="true"].visible')) return;
      write({ ...read(), last: Date.now() });
      setShow(true);
    }, 45e3);
    return () => clearTimeout(t);
  }, [path]);
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(false), 12e3);
    return () => clearTimeout(t);
  }, [show]);
  if (!ready) return null;
  return createPortal(
    <div aria-live="polite" className={`pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] z-[900] flex justify-center px-4 transition-all duration-500 ease-[cubic-bezier(.16,1,.3,1)] lg:top-5 ${show ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0"}`}>
      <div className={`flex w-full max-w-[440px] items-center gap-3 rounded-full bg-[#06140c]/92 py-1.5 pl-1.5 pr-2 text-white shadow-[0_18px_40px_-14px_rgba(0,0,0,.55),0_0_0_1px_rgba(255,255,255,.08)] backdrop-blur-md ${show ? "pointer-events-auto" : ""}`}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#00c46a] text-[#06140c]">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z" /></svg>
        </span>
        <Link href="/dashboard/referrals" onClick={() => { write({ ...read(), done: true }); setShow(false); }} className="min-w-0 flex-1">
          <span className="line-clamp-2 block text-[13.5px] font-medium leading-snug">{text}</span>
          <span className="block text-[12px] text-[#00c46a]">Get my link →</span>
        </Link>
        <button type="button" aria-label="Close" onClick={() => { const s = read(); write({ ...s, closes: s.closes + 1 }); setShow(false); }} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/55 hover:bg-white/10 hover:text-white">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
    </div>,
    document.body,
  );
}
