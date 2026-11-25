"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { aiJobStatus, aiPosterPremiumEditStart, aiPosterPremiumStart } from "@/app/dashboard/ai-actions";
import { inputCls } from "../ui";
import { StatusSheet } from "../status-sheet";
import { ShareImage } from "../share-image";

/**
 * Premium AI redesign of the chosen design: the poster-maker engine remakes the original uploaded
 * artwork for this seller (words, logo, product photo, link), checks it and retries. 2 credits,
 * then 1 credit per change. Takes a minute or two.
 */
export function PremiumRedesign({ templateId, linkId, brief, price, photoId, creditsLeft, onCredits, auto }: { auto?: boolean; templateId: string; linkId: string; brief: string; price: string; photoId: string | null; creditsLeft: number; onCredits: (n: number) => void }) {
  const [res, setRes] = useState<{ id: string; image: string } | null>(null);
  const [error, setError] = useState<{ text: string; upgrade?: boolean } | null>(null);
  const [ask, setAsk] = useState("");
  const [busy, start] = useTransition();
  const [mode, setMode] = useState<"make" | "edit" | null>(null);
  const [sheet, setSheet] = useState<"working" | "success" | "error" | null>(null);
  // The work runs in the background on the server; this checks on it every 4 seconds (up to 6 minutes).
  const wait = async (started: { ok: true; jobId: string } | { ok: false; error: string; upgrade?: boolean }) => {
    if (!started.ok) return started;
    for (let i = 0; i < 90; i++) {
      await new Promise((ok) => setTimeout(ok, 4000));
      const st = await aiJobStatus(started.jobId).catch(() => null);
      if (st && st.status === "done") { const { status: _s, ...out } = st; void _s; return out; }
    }
    return { ok: false as const, error: "This is taking unusually long. Check back in a minute; nothing is charged unless it finishes." };
  };
  const make = () => { setError(null); setMode("make"); setSheet("working"); start(async () => {
    const r = await wait(await aiPosterPremiumStart({ templateId, linkId, brief, price, photoId }));
    if (!r.ok) { setError({ text: r.error, upgrade: r.upgrade }); setSheet("error"); return; }
    setRes({ id: r.id, image: r.image }); onCredits(r.creditsLeft); setSheet("success");
  }); };
  // Started from "Make my poster": run once as soon as it appears (the seller already confirmed the cost).
  const started = useRef(false);
  useEffect(() => { if (auto && !started.current) { started.current = true; make(); } });
  const edit = () => { if (!res || !ask.trim()) return; setError(null); setMode("edit"); start(async () => {
    const r = await wait(await aiPosterPremiumEditStart({ id: res.id, request: ask }));
    if (!r.ok) { setError({ text: r.error, upgrade: r.upgrade }); return; }
    setRes({ id: r.id, image: r.image }); setAsk(""); onCredits(r.creditsLeft);
  }); };

  return (
    <div className="rounded-[26px] bg-[#0f1a14] p-4 text-white sm:p-5">
      <StatusSheet open={!!sheet} state={sheet ?? "working"} onClose={() => setSheet(null)}
        title={sheet === "working" ? "The AI is remaking your design…" : sheet === "error" ? "There is a problem" : "Your poster is ready"}
        body={sheet === "working" ? "Planning the words, painting the poster and checking it. About 1–2 minutes; keep this page open." : sheet === "error" ? error?.text : "Download it, or ask for any change (1 credit each)."}
        actions={sheet === "error" ? [{ label: "Close", primary: true }] : [{ label: "See my poster", primary: true }]} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold tracking-[-0.01em]">✦ AI redesign</p>
          <p className="mt-0.5 max-w-md text-[13px] text-white/70">The AI remakes this design&apos;s original artwork for your business: your words, logo, product photo and link, at full quality. Takes about 1–2 minutes.</p>
        </div>
        {!res && <button onClick={make} disabled={busy || !brief.trim()} className="h-11 shrink-0 rounded-full bg-[#00c46a] px-5 text-[14px] font-semibold text-[#06140c] disabled:opacity-50">{busy ? "Designing…" : "Redesign · 2 credits"}</button>}
      </div>
      {busy && mode === "make" && <p className="mt-3 text-[13px] text-white/70">Planning the copy, painting the poster and checking it. Keep this page open…</p>}
      {error && <p className="mt-3 rounded-2xl bg-white/10 px-3.5 py-2.5 text-[13px] text-[#ffd8a8]">{error.text} {error.upgrade && <Link href="/dashboard/billing" className="font-medium underline">See plans</Link>}</p>}
      {res && (
        <div className="mt-4 grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,280px)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={res.image} alt="Your AI-redesigned poster" className={`w-full rounded-[18px] bg-white/5 ${busy ? "opacity-60" : ""}`} />
          <div className="flex flex-col gap-2.5">
            <p className="text-[13.5px] font-medium">Change anything <span className="font-normal text-white/60">· 1 credit · {creditsLeft} left</span></p>
            <form onSubmit={(e) => { e.preventDefault(); edit(); }} className="flex gap-2">
              <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="e.g. make the price bigger" aria-label="Ask for a change to the AI poster" className={`${inputCls} min-w-0 flex-1 !bg-white/95`} />
              <button disabled={busy || !ask.trim()} className="h-12 shrink-0 rounded-full bg-white px-4 text-[14px] font-semibold text-[#0f1a14] disabled:opacity-40">{busy && mode === "edit" ? "…" : "Send"}</button>
            </form>
            <div className="flex flex-wrap gap-2">
              <ShareImage src={res.image} filename="knotfy-poster.png" label="Share poster" className="h-11 flex-1 rounded-full bg-[#00c46a] text-[14px] font-semibold text-[#06140c] disabled:opacity-60" />
              <a href={`${res.image}?download=1`} className="grid h-11 flex-1 place-items-center rounded-full bg-white/15 text-[14px] font-semibold text-white">Download</a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
