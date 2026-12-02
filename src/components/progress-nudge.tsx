"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { POPUP, usePopupTurn } from "@/lib/popup-queue";

/**
 * When a seller comes back and their page is unfinished: one pop-up for the most important next step,
 * with a button that takes them to the exact field (and the guide). Skipped if they already came here
 * from that step's email, or tapped "Later" in the last 2 days.
 */
export function ProgressNudge({ step, title, why, cta, href, done, total, detail }: { step: string; title: string; why: string; cta: string; href: string; done: number; total: number; detail?: string }) {
  const path = usePathname();
  const busy = /^\/dashboard\/(profile|links\/|start-trial|billing|checkout|bio-link)/.test(path);
  const [want, setWant] = useState(false);
  const open = usePopupTurn("progress", want && !busy, POPUP.progress);
  const skipKey = `kn-progress-skip:${step}`;
  useEffect(() => {
    try { if (Date.now() - Number(localStorage.getItem(skipKey) || 0) < 2 * 864e5) return; } catch {}
    const t = setTimeout(() => setWant(true), 1200);
    return () => clearTimeout(t);
  }, [skipKey]);
  const later = () => { try { localStorage.setItem(skipKey, String(Date.now())); } catch {} setWant(false); };
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center" onClick={later}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-full max-w-[420px] overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.45)]">
        <div className="bg-[radial-gradient(120%_90%_at_20%_0%,#e7fbef_0%,#f4f7ff_55%,#ffffff_100%)] px-6 pb-6 pt-6">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0a9f5c]">Your page · {done} of {total} done</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[.07]"><div className="h-full rounded-full bg-[#0a9f5c]" style={{ width: `${(done / total) * 100}%` }} /></div>
          <h2 className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#111]">{title}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-black/60">{why}</p>
          {detail && <p className="mt-3 rounded-[12px] bg-[#fff7e6] px-3 py-2.5 text-[13.5px] leading-snug text-[#7a4f00]">{detail}</p>}
        </div>
        <div className="flex gap-2.5 border-t border-black/[.06] px-5 py-4">
          <button type="button" onClick={later} className="h-11 rounded-full px-4 text-[14px] font-medium text-black/55">Later</button>
          <Link href={href} onClick={later} className="flex h-11 flex-1 items-center justify-center rounded-full bg-[#111] text-[14.5px] font-semibold text-white">{cta}</Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
