"use client";
import { useState } from "react";

/** Something in a blog post the reader can copy with one tap. */
export function CopyBox({ title, text }: { title: string; text: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* they can still select it */ } };
  return (
    <div className="mt-7 overflow-hidden rounded-[22px] bg-[#f5f5f7]">
      <div className="flex items-center justify-between gap-3 py-2 pl-5 pr-2">
        <p className="text-[14.5px] font-semibold text-ink">{title}</p>
        <button type="button" onClick={copy} className="min-h-11 shrink-0 rounded-full bg-ink px-5 text-[14px] font-semibold text-white transition active:scale-95"><span aria-live="polite">{done ? "Copied" : "Copy"}</span></button>
      </div>
      <p className="whitespace-pre-wrap break-words px-5 pb-5 pt-1 text-[16px] leading-[1.6] text-ink-2">{text}</p>
    </div>
  );
}
