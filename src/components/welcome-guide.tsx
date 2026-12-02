"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { POPUP, usePopupTurn } from "@/lib/popup-queue";

/** A new seller's first visit (no page yet): offer the guided setup. Once per browser. */
export function WelcomeGuide({ firstName }: { firstName: string }) {
  const path = usePathname();
  const busy = path.startsWith("/dashboard/links/new") || path.startsWith("/dashboard/start-trial") || path.startsWith("/dashboard/billing") || path.startsWith("/dashboard/checkout");
  const [want, setWant] = useState(false);
  const open = usePopupTurn("welcome", want && !busy, POPUP.welcome);
  useEffect(() => {
    try { if (localStorage.getItem("kn-welcome")) return; } catch {}
    const t = setTimeout(() => setWant(true), 900);
    return () => clearTimeout(t);
  }, []);
  const close = () => { try { localStorage.setItem("kn-welcome", "1"); } catch {} setWant(false); };
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center" onClick={close}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-full max-w-[420px] overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.45)]">
        <div className="bg-[radial-gradient(120%_90%_at_20%_0%,#e7fbef_0%,#f4f7ff_55%,#ffffff_100%)] px-6 pb-6 pt-7">
          <p className="text-[30px]">👋</p>
          <h2 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#111]">Welcome to Knotfy{firstName ? `, ${firstName}` : ""}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-black/60">Want us to walk you through it? Four quick questions and your page is live, in about 2 minutes. We&apos;ll even name your products from your photos.</p>
          <ol className="mt-4 space-y-2 text-[14px] text-black/75">
            {["Your business name", "Your WhatsApp number", "A few photos of what you sell", "Check the details, add prices"].map((t, i) => (
              <li key={t} className="flex items-center gap-2.5"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#0a9f5c] text-[12px] font-semibold text-white">{i + 1}</span>{t}</li>
            ))}
          </ol>
        </div>
        <div className="flex gap-2.5 border-t border-black/[.06] px-5 py-4">
          <button type="button" onClick={close} className="h-11 rounded-full px-4 text-[14px] font-medium text-black/55">Look around first</button>
          <Link href="/dashboard/links/new" onClick={close} className="flex h-11 flex-1 items-center justify-center rounded-full bg-[#111] text-[14.5px] font-semibold text-white">Yes, guide me</Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
