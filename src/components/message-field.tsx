"use client";
import { useState } from "react";
import { sellerVoice, suggestMessage } from "@/lib/message-check";
import { inputCls } from "./ui";

/** The starting message, with a live check that it's written as the buyer (and a one-tap fix). */
export function MessageField({ id, defaultValue, business, what, value: controlled, onChange }: { id: string; defaultValue?: string; business: string; what?: string; value?: string; onChange?: (v: string) => void }) {
  const [own, setOwn] = useState(defaultValue ?? "");
  const value = controlled ?? own;
  const set = (v: string) => { setOwn(v); onChange?.(v); };
  const wrong = sellerVoice(value);
  const suggestion = suggestMessage(business, what);
  return (
    <div>
      <textarea id={id} name="message" rows={3} maxLength={500} value={value} onChange={(e) => set(e.target.value)} className={`${inputCls} h-auto resize-none py-2.5 ${wrong ? "ring-2 ring-[#f5a524]/60" : ""}`} />
      <p className="mt-1.5 text-[12.5px] leading-snug text-muted">Buyers send this to you when they tap &ldquo;Chat on WhatsApp&rdquo;, so write it as the buyer would.</p>
      {wrong && (
        <div className="mt-2 rounded-[14px] bg-[#fff7e6] px-3.5 py-3 text-[13px] leading-snug text-[#7a4f00]">
          This sounds like you talking (&ldquo;we&rdquo;, &ldquo;our&rdquo;…), but the buyer is the one who sends it. Try:
          <span className="mt-1.5 block font-medium text-[#4a3000]">&ldquo;{suggestion}&rdquo;</span>
          <button type="button" onClick={() => set(suggestion)} className="mt-2 rounded-full bg-[#7a4f00] px-3 py-1.5 text-[12.5px] font-semibold text-white">Use this message</button>
        </div>
      )}
    </div>
  );
}
