"use client";
import { POPUP, usePopupTurn } from "@/lib/popup-queue";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { askGoogleFaster, startGoogleJourney } from "@/app/dashboard/google-actions";

/** Overview card for Pro/Business sellers: ask the Knotfy team to send their page to Google now. */
export function GoogleFaster({ business, state, popup = false, missing = [], guideKey }: { business: string; state: "none" | "pending" | "done"; popup?: boolean; missing?: string[]; guideKey?: string }) {
  const blocked = state === "none" && missing.length > 0;
  const [now, setNow] = useState(state);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  // Remember they want Google, then open the first thing to fix. When the page is complete the request
  // is sent by itself (see lib/journey), so they never have to come back here.
  const finish = () => start(async () => { shut(); router.push(await startGoogleJourney().catch(() => `/dashboard/profile${guideKey ? `?guide=${guideKey}` : ""}`)); });
  const [want, setOpen] = useState(false);
  const open = usePopupTurn("google", want, POPUP.google); // waits its turn behind other pop-ups
  // The pop-up shows once per seller; after that, the card on the Overview stays for later.
  useEffect(() => {
    if (!popup) return;
    try { if (localStorage.getItem("kn-gfast-pop")) return; } catch {}
    const t = setTimeout(() => setOpen(true), 1500);
    return () => clearTimeout(t);
  }, [popup]);
  const shut = () => { try { localStorage.setItem("kn-gfast-pop", "1"); } catch {} setOpen(false); };
  const ask = () => start(async () => {
    const r = await askGoogleFaster().catch(() => ({ error: "Couldn't reach Knotfy. Try again." }));
    if ("ok" in r && r.ok) setNow("pending"); else setError(r.error ?? "Something went wrong.");
  });
  if (now === "done") return null;
  const sheet = open && createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center" onClick={shut}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-full max-w-[420px] overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.45)]">
        <div className="bg-[radial-gradient(120%_90%_at_20%_0%,#e7fbef_0%,#f4f7ff_55%,#ffffff_100%)] px-5 pb-5 pt-6 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-white text-[22px] shadow-[0_0_0_1px_rgba(0,0,0,.06)]">🔎</span>
          <h2 className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#111]">{now === "pending" ? "You're in the queue" : `Show ${business} on Google`}</h2>
          <p className="mx-auto mt-2 max-w-[320px] text-[14.5px] leading-snug text-black/60">
            {now === "pending" ? "We'll send your page to Google ourselves and tell you when to search your name, usually within a day."
              : blocked ? "Google only shows complete pages. Tap Finish my page and we'll show you each step. When you're done, we send it to Google for you:"
              : "We'll send your page to Google ourselves. Tomorrow, search your business name and see it there."}
          </p>
          {blocked && now === "none" && <ul className="mx-auto mt-3 max-w-[320px] space-y-1.5 text-left text-[13.5px] text-black/75">{missing.map((m) => <li key={m} className="flex gap-2"><span className="text-black/30">○</span>{m}</li>)}</ul>}
          {error && <p className="mt-2 text-[13px] text-red-600">{error}</p>}
        </div>
        <div className="flex gap-2.5 border-t border-black/[.06] px-5 py-4">
          {now === "pending" ? (
            <button type="button" onClick={shut} className="h-11 flex-1 rounded-full bg-[#111] text-[14.5px] font-semibold text-white">Great</button>
          ) : (
            <>
              <button type="button" onClick={shut} className="h-11 rounded-full px-4 text-[14px] font-medium text-black/55">Later</button>
              {blocked ? (
                <button type="button" disabled={busy} onClick={finish} className="flex h-11 flex-1 items-center justify-center rounded-full bg-[#111] text-[14.5px] font-semibold text-white disabled:opacity-60">{busy ? "Opening…" : "Finish my page"}</button>
              ) : (
                <button type="button" disabled={busy} onClick={ask} className="h-11 flex-1 rounded-full bg-[#111] text-[14.5px] font-semibold text-white disabled:opacity-60">{busy ? "Sending…" : "Show me on Google"}</button>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
  return (<>{sheet}
    <section className="rise rise-2 flex flex-col gap-3 rounded-[24px] bg-[radial-gradient(120%_120%_at_0%_0%,#e7fbef_0%,#f5f7ff_60%,#ffffff_100%)] p-5 shadow-[0_0_0_1px_rgba(0,0,0,.06)] sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0a9f5c]">Google</p>
        <p className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-ink">{now === "pending" ? `${business} is in the queue for Google` : `Get ${business} on Google faster`}</p>
        <p className="mt-0.5 text-[13.5px] leading-snug text-muted">
          {now === "pending"
            ? "We'll send your page to Google ourselves and tell you when to search your name, usually within a day."
            : blocked ? `Google shows complete pages. Still to do: ${missing.map((m) => m.toLowerCase()).join(" · ")}.`
            : "We'll send your page to Google ourselves, so buyers searching your name find you sooner."}
        </p>
        {error && <p className="mt-1 text-[13px] text-red-600">{error}</p>}
      </div>
      {now === "none" && blocked && (
        <button type="button" disabled={busy} onClick={finish} className="flex h-11 shrink-0 items-center rounded-full bg-[#111] px-5 text-[14px] font-semibold text-white disabled:opacity-60">{busy ? "Opening…" : "Finish my page"}</button>
      )}
      {now === "none" && !blocked && (
        <button type="button" disabled={busy} onClick={ask}
          className="h-11 shrink-0 rounded-full bg-[#111] px-5 text-[14px] font-semibold text-white disabled:opacity-60">{busy ? "Sending…" : "Put me on Google"}</button>
      )}
    </section>
  </>);
}
