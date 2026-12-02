"use client";
import { useEffect, useState } from "react";
import { confetti } from "@/lib/confetti";
import { clearCelebration } from "@/app/dashboard/celebrate-actions";

/** Once, on the dashboard home after a seller finishes their page: confetti and a short "you did it". */
export function Celebrate({ title, body }: { title: string; body: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => { setShow(true); confetti(); void clearCelebration().catch(() => null); }, 500);
    const h = setTimeout(() => setShow(false), 7500);
    return () => { clearTimeout(t); clearTimeout(h); };
  }, []);
  if (!show) return null;
  return (
    <div className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+68px)] z-[90] mx-auto max-w-[420px] lg:top-6" role="status">
      <button type="button" onClick={() => setShow(false)} className="kn-pop flex w-full items-center gap-3 rounded-[20px] bg-[#0b1a12] px-4 py-3.5 text-left text-white shadow-[0_20px_50px_-20px_rgba(0,0,0,.6)]">
        <span className="text-[26px]" aria-hidden>🎉</span>
        <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{title}</span><span className="block text-[13px] leading-snug text-white/70">{body}</span></span>
      </button>
    </div>
  );
}
