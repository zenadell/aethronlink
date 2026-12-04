"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { publishShowcase, removeShowcase, showcaseStatus, startShowcase, unpublishShowcase } from "@/app/admin/posters/showcase/actions";
import { StatusSheet } from "../status-sheet";
import { ShowcaseFixer } from "./showcase-fixer";

export type Saved = { id: string; note: string; painter: string; pro: string; starter: string; published: boolean; costUsd: number; createdAt: string; design: string };
type Design = { id: string; name: string; preview: string };
const PAINTERS = [
  { id: "gpt-image-2.6-sunburst", name: "GPT Image 2.6 Sunburst", hint: "OpenAI key · best text" },
  { id: "gemini-3.1-flash-lite-image", name: "Gemini Flash-Lite Image", hint: "Needs a Gemini key with credit" },
];

/** Pick a library design, say what it should say, generate, then publish a saved pair to the upgrade pop-up. */
/** ads: Admin → Ads (Knotfy's own ads). Same GPT engine; no pop-up publishing, a Download button instead. */
export function ShowcaseStudio({ designs, saved, ads = false }: { designs: Design[]; saved: Saved[]; ads?: boolean }) {
  const router = useRouter();
  const [pick, setPick] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [painter, setPainter] = useState(PAINTERS[0].id);
  const [sheet, setSheet] = useState<{ state: "working" | "success" | "error"; text?: string } | null>(null);
  const [, start] = useTransition();
  const list = useMemo(() => designs.filter((d) => !q.trim() || d.name.toLowerCase().includes(q.trim().toLowerCase())), [designs, q]);
  const live = saved.find((s) => s.published);
  const [working, setWorking] = useState(false);
  const [fixing, setFixing] = useState<string | null>(null);
  const go = async () => {
    if (!pick || working) return;
    setWorking(true); setSheet({ state: "working" });
    try {
      const r = await startShowcase({ templateId: pick, note, painter });
      if (!r.ok) { setSheet({ state: "error", text: r.error }); return; }
      // The job runs in the background; check on it every 5 seconds (up to 6 minutes).
      for (let i = 0; i < 72; i++) {
        await new Promise((ok) => setTimeout(ok, 5000));
        const st = await showcaseStatus(r.id).catch(() => null);
        if (!st || st.status === "working") continue;
        if (st.status === "failed") { setSheet({ state: "error", text: st.error }); return; }
        setSheet({ state: "success" }); router.refresh(); return;
      }
      setSheet({ state: "error", text: "It's taking unusually long. Refresh this page in a minute to see if it finished." });
    } catch {
      setSheet({ state: "error", text: "Lost connection while generating. Refresh this page in a minute to see if it finished." });
    } finally { setWorking(false); }
  };
  const act = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });

  return (
    <>
      {!ads && <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-semibold">Showing in the pop-up now</h2>
          {live && <button type="button" onClick={() => act(() => unpublishShowcase(live.id))} className="text-[13px] font-medium text-muted underline">Use the built-in example instead</button>}
        </div>
        {live ? <Pair s={live} /> : <p className="mt-2 text-[13.5px] text-muted">The built-in example. Generate a pair below and publish it.</p>}
      </section>}

      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">1 · Pick a design</h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the library" aria-label="Search designs" className="mt-3 h-11 w-full rounded-full bg-[#f5f5f2] px-4 text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
        <div className="mt-3 grid max-h-[520px] grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-5 lg:grid-cols-7">
          {list.map((d) => (
            <button key={d.id} type="button" onClick={() => setPick(d.id)} aria-pressed={pick === d.id} className={`overflow-hidden rounded-[14px] bg-white p-1 text-left transition ${pick === d.id ? "shadow-[0_0_0_2.5px_var(--brand)]" : "shadow-[0_0_0_1px_rgba(17,24,20,.08)] hover:shadow-[0_0_0_1px_rgba(17,24,20,.22)]"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.preview} alt={d.name} loading="lazy" className="aspect-[4/5] w-full rounded-[10px] bg-[#f4f4f1] object-cover" />
              <p className="truncate px-1 pb-0.5 pt-1 text-[11.5px] text-muted">{d.name}</p>
            </button>
          ))}
          {!list.length && <p className="col-span-full py-6 text-center text-[13px] text-muted">No designs. Import some in the Poster library.</p>}
        </div>

        <h2 className="mt-6 text-[17px] font-semibold">2 · What should it say? <span className="text-[13px] font-normal text-muted">optional</span></h2>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} placeholder={ads ? "Tell the AI what the ad should say, e.g. Headline 'Join Knotfy this Christmas', line '7 days free, all Pro features', button 'Start free'" : "e.g. Headline 'Sell more on WhatsApp', ribbon '7-day free trial', and mention the AI poster maker"} className="mt-3 w-full resize-none rounded-2xl bg-[#f5f5f2] px-4 py-3 text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />

        <h2 className="mt-5 text-[17px] font-semibold">3 · Painter</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {PAINTERS.map((p) => (
            <button key={p.id} type="button" onClick={() => setPainter(p.id)} className={`rounded-2xl px-4 py-2.5 text-left text-[13.5px] ${painter === p.id ? "bg-ink text-white" : "bg-[#f5f5f2] text-ink-2"}`}>
              <span className="block font-medium">{p.name}</span><span className={`block text-[11.5px] ${painter === p.id ? "text-white/70" : "text-muted"}`}>{p.hint}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[12px] text-muted">Reading the design, planning and the quality check use the engine brain chosen in Admin → AI keys (GPT by default).</p>

        <button type="button" onClick={go} disabled={!pick || working} className="mt-5 h-12 w-full rounded-full bg-brand text-[15px] font-semibold text-white disabled:opacity-50 sm:w-auto sm:px-8">{working ? "Generating…" : pick ? "Generate" : "Pick a design first"}</button>
      </section>

      {saved.length > 0 && (
        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold">{ads ? "Your ad posters" : "Saved pairs"}</h2>
          <ul className="mt-4 space-y-4">
            {saved.map((s) => (
              <li key={s.id} className="rounded-[22px] bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
                {fixing === s.id ? <ShowcaseFixer id={s.id} onClose={() => { setFixing(null); router.refresh(); }} /> : ads ? <Single s={s} /> : <Pair s={s} />}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12px] text-muted">{s.design} · {s.painter.startsWith("gpt") ? "GPT Image" : "Gemini Flash-Lite"} · ${s.costUsd.toFixed(3)} · {new Date(s.createdAt).toLocaleDateString("en-GB")}{s.note ? ` · “${s.note.slice(0, 60)}”` : ""}</p>
                  <div className="flex gap-2">
                    {fixing !== s.id && <button type="button" onClick={() => setFixing(s.id)} className="h-9 rounded-full bg-white px-4 text-[13px] font-semibold text-ink shadow-[0_0_0_1px_rgba(17,24,20,.14)]">Fix an area</button>}
                    {ads ? <a href={s.pro} download={`knotfy-ad-${s.id.slice(-6)}.png`} className="h-9 rounded-full bg-brand px-4 text-[13px] font-semibold leading-9 text-white">Download PNG</a>
                      : s.published ? <span className="rounded-full bg-brand-soft px-3 py-1.5 text-[12.5px] font-semibold text-brand">● In the pop-up</span>
                      : <button type="button" onClick={() => act(() => publishShowcase(s.id))} className="h-9 rounded-full bg-ink px-4 text-[13px] font-semibold text-white">Publish</button>}
                    <button type="button" onClick={() => { if (confirm("Remove this pair from the list?")) act(() => removeShowcase(s.id)); }} className="h-9 rounded-full px-3 text-[13px] font-medium text-danger">Remove</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <StatusSheet open={!!sheet} state={sheet?.state ?? "working"} onClose={() => setSheet(null)}
        title={sheet?.state === "working" ? (ads ? "Making your ad poster…" : "Generating the showcase…") : sheet?.state === "error" ? "There is a problem" : "Your showcase is ready"}
        body={sheet?.state === "working" ? "Planning, painting and checking. About 1–3 minutes. It runs in the background; keep this page open to see it finish." : sheet?.state === "error" ? sheet.text : ads ? "It's saved below. Download it, or fix any single area." : "It's saved below. Press Publish to put it in the upgrade pop-up."}
        actions={sheet?.state === "error" ? [{ label: "Close", primary: true }] : [{ label: "See it", primary: true }]} />
    </>
  );
}

function Single({ s }: { s: Saved }) {
  return (
    <figure className="mt-1 max-w-[340px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={s.pro} alt="Ad poster" className="w-full rounded-[14px] shadow-[0_8px_30px_-8px_rgba(0,0,0,.3)]" />
    </figure>
  );
}

function Pair({ s }: { s: Saved }) {
  return (
    <div className="mt-3 grid max-w-[520px] grid-cols-2 gap-3">
      <figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={s.starter} alt="Starter version" className="aspect-[4/5] w-full rounded-[14px] object-cover shadow-[0_0_0_1px_rgba(0,0,0,.06)]" />
        <figcaption className="mt-1.5 text-[11.5px] text-muted">Starter · Signature design</figcaption>
      </figure>
      <figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={s.pro} alt="Pro version" className="aspect-[4/5] w-full rounded-[14px] object-cover object-top shadow-[0_8px_30px_-8px_rgba(0,0,0,.3)]" />
        <figcaption className="mt-1.5 text-[11.5px] font-medium text-ink-2">Pro · AI redesign</figcaption>
      </figure>
    </div>
  );
}
