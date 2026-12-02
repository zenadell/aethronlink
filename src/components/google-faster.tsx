"use client";
import { useState, useTransition } from "react";
import { askGoogleFaster } from "@/app/dashboard/google-actions";

/** Overview card for Pro/Business sellers: ask the Knotfy team to send their page to Google now. */
export function GoogleFaster({ business, state }: { business: string; state: "none" | "pending" | "done" }) {
  const [now, setNow] = useState(state);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (now === "done") return null;
  return (
    <section className="rise rise-2 flex flex-col gap-3 rounded-[24px] bg-[radial-gradient(120%_120%_at_0%_0%,#e7fbef_0%,#f5f7ff_60%,#ffffff_100%)] p-5 shadow-[0_0_0_1px_rgba(0,0,0,.06)] sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0a9f5c]">Google</p>
        <p className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-ink">{now === "pending" ? `${business} is in the queue for Google` : `Get ${business} on Google faster`}</p>
        <p className="mt-0.5 text-[13.5px] leading-snug text-muted">
          {now === "pending"
            ? "We'll send your page to Google ourselves and tell you when to search your name, usually within a day."
            : "We'll send your page to Google ourselves, so buyers searching your name find you sooner."}
        </p>
        {error && <p className="mt-1 text-[13px] text-red-600">{error}</p>}
      </div>
      {now === "none" && (
        <button type="button" disabled={busy} onClick={() => start(async () => { const r = await askGoogleFaster().catch(() => ({ error: "Couldn't reach Knotfy. Try again." })); if ("ok" in r && r.ok) setNow("pending"); else setError(r.error ?? "Something went wrong."); })}
          className="h-11 shrink-0 rounded-full bg-[#111] px-5 text-[14px] font-semibold text-white disabled:opacity-60">{busy ? "Sending…" : "Put me on Google"}</button>
      )}
    </section>
  );
}
