"use client";
import { useOptimistic, useTransition } from "react";
import { setLandingAll } from "@/app/dashboard/actions";

/**
 * "When buyers tap your link": profile first, or straight into the WhatsApp chat.
 * Small and quiet, but always next to the link so nobody has to hunt for it.
 * It sets the main link and every tracked link made from it.
 */
export function LandingSwitch({ linkId, landing, mixed }: { linkId: string; landing: string; mixed?: boolean }) {
  const [busy, start] = useTransition();
  const [on, setOn] = useOptimistic(landing === "direct" ? "direct" : "page");
  const pick = (v: "page" | "direct") => { if (v === on && !mixed) return; start(async () => { setOn(v); await setLandingAll(linkId, v); }); };
  return (
    <div className="inline-flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-[18px] bg-white py-1 pl-3.5 pr-1 shadow-[0_0_0_1px_rgba(17,24,20,.08)]">
      <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink-2">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="text-brand"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" /></svg>
        When buyers tap your link, open
      </span>
      <div role="radiogroup" aria-label="When buyers tap your link" className={`inline-flex rounded-full bg-black/[.05] p-0.5 text-[12.5px] ${busy ? "opacity-70" : ""}`}>
        {([["page", "Your profile"], ["direct", "WhatsApp chat"]] as const).map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={on === v} onClick={() => pick(v)}
            className={`rounded-full px-3 py-1 transition ${on === v ? "bg-ink font-medium text-white" : "text-ink-2 hover:text-ink"}`}>{l}</button>
        ))}
      </div>
      {mixed && <span className="basis-full pb-1 text-[11.5px] text-muted">Some tracked links open differently · tap one to use it everywhere</span>}
    </div>
  );
}
