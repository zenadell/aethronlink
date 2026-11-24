"use client";
import { useCallback, useEffect, useState } from "react";
import { createLogLink, revokeLogLink } from "@/app/admin/logs/actions";
import { CopyButton } from "../copy";

type Line = { at: string; level: "info" | "warn" | "error"; area: string; jobId: string; message: string; ms: number | null; detail: unknown };
const AREAS = ["", "showcase", "premium", "gpt", "gemini", "paint", "email", "request", "browser"];
const AREA_NAME: Record<string, string> = { "": "Everything", showcase: "Showcase", premium: "AI redesign", gpt: "GPT calls", gemini: "Gemini calls", paint: "Painting", email: "Emails", request: "Server crashes", browser: "Error pages" };
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const secs = (ms: number | null) => (ms == null ? "" : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);

/** Live log: filters, auto-refresh every 4 seconds, click a job to see just its steps, open a line for details. */
export function LogsViewer({ linkExp }: { linkExp: number | null }) {
  const [area, setArea] = useState("");
  const [problems, setProblems] = useState(false);
  const [job, setJob] = useState("");
  const [live, setLive] = useState(true);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [link, setLink] = useState<{ url: string; exp: number } | null>(null);
  const [hasLink, setHasLink] = useState(!!linkExp);

  const load = useCallback(async () => {
    const q = new URLSearchParams({ limit: "300" });
    if (area) q.set("area", area);
    if (problems) q.set("level", "problems");
    if (job) q.set("job", job);
    const r = await fetch(`/api/logs?${q}`, { cache: "no-store" }).catch(() => null);
    if (r?.ok) setLines(await r.json());
  }, [area, problems, job]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!live) return; const t = setInterval(() => void load(), 4000); return () => clearInterval(t); }, [live, load]);

  return (
    <>
      <section className="glass-card rounded-[26px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
            {AREAS.map((a) => <button key={a || "all"} type="button" onClick={() => { setArea(a); setJob(""); }} className={`shrink-0 rounded-full px-3 py-1.5 text-[12.5px] ${area === a && !job ? "bg-ink font-medium text-white" : "bg-black/[.05] text-ink-2"}`}>{AREA_NAME[a]}</button>)}
          </div>
          <button type="button" onClick={() => setProblems(!problems)} className={`rounded-full px-3 py-1.5 text-[12.5px] ${problems ? "bg-danger text-white" : "bg-black/[.05] text-ink-2"}`}>{problems ? "✓ " : ""}Problems only</button>
          <button type="button" onClick={() => setLive(!live)} className={`ml-auto rounded-full px-3 py-1.5 text-[12.5px] font-medium ${live ? "bg-brand-soft text-brand" : "bg-black/[.05] text-ink-2"}`}>{live ? "● Live" : "Paused"}</button>
        </div>
        {job && <p className="mt-3 text-[13px] text-ink-2">Showing one job <span className="font-mono text-muted">…{job.slice(-6)}</span> · <button type="button" onClick={() => setJob("")} className="font-medium text-brand underline">show everything</button></p>}

        <div className="mt-3 overflow-hidden rounded-2xl bg-[#0f1411] font-mono text-[12px] leading-relaxed text-[#d7e2db]">
          {lines === null ? <p className="p-4 text-[#7d8a83]">Loading…</p> : !lines.length ? <p className="p-4 text-[#7d8a83]">Nothing logged yet. Generate a showcase or an AI redesign and the steps appear here live.</p> : (
            <ul className="max-h-[640px] divide-y divide-white/[.05] overflow-y-auto">
              {lines.map((l, i) => (
                <li key={`${l.at}-${i}`}>
                  <button type="button" onClick={() => setOpen(open === i ? null : i)} className="flex w-full flex-wrap items-start gap-x-3 gap-y-0.5 px-3.5 py-2 text-left hover:bg-white/[.03] sm:flex-nowrap">
                    <span className="shrink-0 text-[#7d8a83]">{time(l.at)}</span>
                    <span className={`w-[3.4rem] shrink-0 font-semibold ${l.level === "error" ? "text-[#ff7b7b]" : l.level === "warn" ? "text-[#ffc46b]" : "text-[#5fd39a]"}`}>{l.level.toUpperCase()}</span>
                    <span className="shrink-0 text-[#9fb3a7]">{AREA_NAME[l.area] ?? l.area}</span>
                    {l.ms != null && <span className="ml-auto shrink-0 text-[#9fb3a7] sm:order-last">{secs(l.ms)}</span>}
                    {/* On phones the message gets its own full-width line */}
                    <span className="min-w-0 basis-full break-words text-white sm:basis-0 sm:flex-1">{l.message}</span>
                  </button>
                  {open === i && (
                    <div className="px-3.5 pb-3">
                      {l.jobId && <button type="button" onClick={() => { setJob(l.jobId); setArea(""); }} className="mb-2 rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] text-white">See every step of this job →</button>}
                      {l.detail != null && <pre className="whitespace-pre-wrap break-words rounded-xl bg-black/30 p-3 text-[11.5px] text-[#c9d6ce]">{JSON.stringify(l.detail, null, 2)}</pre>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Private read-only link</h2>
        <p className="mt-1 max-w-2xl text-[13px] text-muted">A link that shows the log as plain text without signing in, so you can paste it to Claude (or anyone helping you) when something goes wrong. It only shows the log, expires after 90 days, and making a new one turns the old one off.</p>
        {link ? (
          <div className="mt-3 space-y-2">
            <p className="break-all rounded-2xl bg-[#f6f6f3] p-3 font-mono text-[12.5px] text-ink-2">{link.url}</p>
            <div className="flex flex-wrap items-center gap-2"><CopyButton text={link.url} label="Copy link" className="!h-10 !px-4" /><span className="text-[12px] text-muted">Shown once. Copy it now.</span></div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={async () => { const r = await createLogLink(); setLink(r); setHasLink(true); }} className="h-10 rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white">{hasLink ? "Make a new link" : "Create link"}</button>
            {hasLink && <button type="button" onClick={async () => { await revokeLogLink(); setHasLink(false); }} className="h-10 rounded-full px-4 text-[13.5px] font-medium text-danger">Turn the link off</button>}
            {hasLink && linkExp && <span className="text-[12px] text-muted">A link is active until {new Date(linkExp).toLocaleDateString("en-GB")}.</span>}
          </div>
        )}
      </section>
    </>
  );
}
