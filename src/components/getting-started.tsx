"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** After the page is live: the next few steps, ticked off as the seller does them. Hides when done or dismissed. */
export type Step = { key: string; title: string; hint: string; done: boolean; href?: string; cta?: string; copy?: string };

export function GettingStarted({ steps }: { steps: Step[] }) {
  const [hidden, setHidden] = useState(true);
  const [copied, setCopied] = useState(false);
  useEffect(() => { try { setHidden(!!localStorage.getItem("kn-getting-started")); } catch { setHidden(false); } }, []);
  const doneN = steps.filter((s) => s.done).length;
  if (hidden || doneN === steps.length) return null;
  const next = steps.find((s) => !s.done);
  return (
    <section className="rise rise-2 rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(0,0,0,.06)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0a9f5c]">Getting started · {doneN} of {steps.length}</p>
          <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.01em] text-ink">Get your first buyers</h2>
        </div>
        <button type="button" onClick={() => { try { localStorage.setItem("kn-getting-started", "1"); } catch {} setHidden(true); }} className="text-[12.5px] text-muted hover:text-ink">Hide</button>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-[#0a9f5c] transition-all" style={{ width: `${(doneN / steps.length) * 100}%` }} /></div>
      <ul className="mt-4 space-y-1">
        {steps.map((s) => {
          const isNext = s === next;
          return (
            <li key={s.key} className={`flex items-center gap-3 rounded-[16px] px-3 py-2.5 ${isNext ? "bg-[#f1fbf5]" : ""}`}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${s.done ? "bg-[#0a9f5c] text-white" : "shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.18)] text-transparent"}`}>✓</span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[14.5px] font-medium ${s.done ? "text-muted line-through decoration-black/20" : "text-ink"}`}>{s.title}</span>
                {!s.done && <span className="block text-[12.5px] leading-snug text-muted">{s.hint}</span>}
              </span>
              {!s.done && s.copy && (
                <button type="button" onClick={() => { void navigator.clipboard?.writeText(s.copy!).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }); }} className={`h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold ${isNext ? "bg-ink text-white" : "bg-black/[.05] text-ink"}`}>{copied ? "Copied ✓" : s.cta ?? "Copy"}</button>
              )}
              {!s.done && !s.copy && s.href && (
                <Link href={s.href} className={`flex h-9 shrink-0 items-center rounded-full px-3.5 text-[13px] font-semibold ${isNext ? "bg-ink text-white" : "bg-black/[.05] text-ink"}`}>{s.cta ?? "Do it"}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
