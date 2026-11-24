"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPost, deletePost, rewritePost, savePost, setPostStatus, togglePosted } from "@/app/admin/marketing/actions";
import { fileToDataUrl } from "../ai/image";
import { CopyButton } from "../copy";
import { inputCls } from "../ui";
import { StatusSheet } from "../status-sheet";

type Platform = "instagram" | "facebook" | "x" | "tiktok" | "linkedin" | "threads" | "whatsapp";
const PLATFORMS: { key: Platform; name: string; open: (t: string) => string }[] = [
  { key: "instagram", name: "Instagram", open: () => "https://www.instagram.com/" },
  { key: "tiktok", name: "TikTok", open: () => "https://www.tiktok.com/upload" },
  { key: "facebook", name: "Facebook", open: () => "https://www.facebook.com/" },
  { key: "x", name: "X", open: (t) => `https://x.com/intent/post?text=${encodeURIComponent(t)}` },
  { key: "linkedin", name: "LinkedIn", open: (t) => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(t)}` },
  { key: "threads", name: "Threads", open: (t) => `https://www.threads.net/intent/post?text=${encodeURIComponent(t)}` },
  { key: "whatsapp", name: "WhatsApp Channel", open: () => "https://web.whatsapp.com/" },
];
type Copy = { kicker: string; headline: string; sub: string; cta: string; points: string[]; stat: string };
export type PostCard = { id: string; day: string; status: string; source: string; topic: string; layout: string; copy: Copy; captions: Partial<Record<Platform, string>>; postedTo: string[]; version: string };

/** "Make a post now": about anything the founder types, or a screenshot of the app. */
export function MarketingComposer() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const [shot, setShot] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ state: "working" | "success" | "error"; text: string } | null>(null);
  const [, start] = useTransition();
  const go = () => {
    setSheet({ state: "working", text: shot ? "Reading your screenshot and writing the post…" : "Writing the post and drawing the image…" });
    start(async () => {
      const fd = new FormData();
      fd.set("note", note);
      if (shot) fd.set("screenshot", shot);
      const r = await createPost(fd);
      if (!r.ok) { setSheet({ state: "error", text: r.error }); return; }
      setNote(""); setShot(null); setSheet({ state: "success", text: "It's at the top of the list. Check it, then post it." });
      router.refresh();
    });
  };
  return (
    <section className="glass-card rounded-[26px] p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold">Make a post now</h2>
      <p className="mt-1 text-[13px] text-muted">Say what it should be about, or add a screenshot of Knotfy on your phone. Leave both empty and the AI picks a topic.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={400} placeholder="e.g. Announce the new poster library · Tip for selling on Status · Black Friday offer" aria-label="What the post is about" className={`${inputCls} h-auto resize-none py-3`} />
        <div className="flex gap-2 sm:flex-col">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setShot(await fileToDataUrl(f, 1400, 0.9)); e.target.value = ""; }} />
          <button type="button" onClick={() => input.current?.click()} className="h-12 flex-1 rounded-full bg-black/[.05] px-5 text-[14px] font-medium">{shot ? "Change screenshot" : "Add screenshot"}</button>
          <button type="button" onClick={go} className="h-12 flex-1 rounded-full bg-ink px-5 text-[14px] font-semibold text-white">Write post</button>
        </div>
      </div>
      {shot && (
        <div className="mt-3 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot} alt="Your screenshot" className="h-20 w-auto rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,.08)]" />
          <button type="button" onClick={() => setShot(null)} className="text-[13px] text-muted underline">Remove</button>
        </div>
      )}
      <StatusSheet open={!!sheet} state={sheet?.state ?? "working"} onClose={() => setSheet(null)}
        title={sheet?.state === "working" ? "Making your post…" : sheet?.state === "error" ? "There is a problem" : "Your post is ready"}
        body={sheet?.text} />
    </section>
  );
}

/** One post: the image, the captions for each platform (copy, open the app, tick when posted), edits. */
export function MarketingPostCard({ p }: { p: PostCard }) {
  const router = useRouter();
  const [tab, setTab] = useState<Platform>("instagram");
  const [editing, setEditing] = useState(false);
  const [copy, setCopy] = useState<Copy>(p.copy);
  const [caps, setCaps] = useState(p.captions);
  const [layout, setLayout] = useState(p.layout);
  const [busy, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const img = `/api/marketing/${p.id}?v=${p.version}`;
  const text = caps[tab] ?? "";
  const plat = PLATFORMS.find((x) => x.key === tab)!;
  const run = (fn: () => Promise<unknown>) => start(async () => { setErr(null); const r = await fn(); if (r && typeof r === "object" && "error" in r && r.error) setErr(String(r.error)); router.refresh(); });

  return (
    <article className="glass-card overflow-hidden rounded-[26px] p-4 sm:p-5">
      <div className="grid gap-5 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt={copy.headline} className={`aspect-[4/5] w-full rounded-[18px] bg-[#06140c] object-cover ${busy ? "opacity-60" : ""}`} />
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <a href={`${img}&download=1`} className="grid h-10 place-items-center rounded-full bg-brand text-[13px] font-semibold text-white">Download image</a>
            <button type="button" disabled={busy} onClick={() => run(() => rewritePost(p.id))} className="h-10 rounded-full bg-black/[.05] text-[13px] font-medium disabled:opacity-50">{busy ? "Working…" : "Write it again"}</button>
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-black/[.05] px-2.5 py-1 text-[12px] font-medium text-ink-2">{p.day}</span>
            <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${p.status === "posted" ? "bg-brand-soft text-brand" : p.status === "skipped" ? "bg-black/[.05] text-muted" : "bg-[#fff4e0] text-[#8a5a00]"}`}>{p.status === "posted" ? `Posted · ${p.postedTo.length}` : p.status === "skipped" ? "Skipped" : "To post"}</span>
            <span className="text-[12.5px] text-muted">{p.topic}{p.source === "screenshot" ? " · from your screenshot" : ""}</span>
          </div>

          <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {PLATFORMS.map((x) => (
              <button key={x.key} type="button" onClick={() => setTab(x.key)} className={`shrink-0 rounded-full px-3 py-1.5 text-[12.5px] ${tab === x.key ? "bg-ink font-medium text-white" : "bg-black/[.05] text-ink-2"}`}>
                {p.postedTo.includes(x.key) ? "✓ " : ""}{x.name}
              </button>
            ))}
          </div>
          {editing
            ? <textarea value={text} onChange={(e) => setCaps({ ...caps, [tab]: e.target.value })} rows={8} aria-label={`${plat.name} caption`} className={`${inputCls} mt-2 h-auto resize-y py-3 text-[14px]`} />
            : <p className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-white p-3.5 text-[14px] leading-relaxed shadow-[0_0_0_1px_rgba(17,24,20,.07)]">{text || "No caption for this one."}</p>}
          <div className="mt-2.5 flex flex-wrap gap-2">
            <CopyButton text={text} label="Copy caption" className="!h-10 !px-4" />
            <a href={plat.open(text)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-full bg-black/[.05] px-4 text-[13px] font-medium">Open {plat.name} ↗</a>
            <button type="button" onClick={() => run(() => togglePosted(p.id, tab))} className={`h-10 rounded-full px-4 text-[13px] font-semibold ${p.postedTo.includes(tab) ? "bg-brand-soft text-brand" : "bg-ink text-white"}`}>{p.postedTo.includes(tab) ? `Posted on ${plat.name} ✓` : `Mark posted on ${plat.name}`}</button>
          </div>
          <p className="mt-2 text-[12px] text-faint">Download the image, copy the caption, post it, then tick it. Instagram and TikTok posts are made in their apps.</p>

          {editing && (
            <div className="mt-4 grid gap-2.5 rounded-2xl bg-[#f6f6f3] p-3.5 sm:grid-cols-2">
              <label className="text-[12px] text-muted">Layout
                <select value={layout} onChange={(e) => setLayout(e.target.value)} className={`${inputCls} mt-1`}>
                  {["statement", "steps", "stat", "phone"].map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </label>
              {(["kicker", "headline", "sub", "cta", "stat"] as const).map((k) => (
                <label key={k} className="text-[12px] capitalize text-muted">{k === "sub" ? "Line under it" : k === "cta" ? "Button" : k}
                  <input value={copy[k]} onChange={(e) => setCopy({ ...copy, [k]: e.target.value })} className={`${inputCls} mt-1`} />
                </label>
              ))}
              {layout === "steps" && [0, 1, 2].map((i) => (
                <label key={i} className="text-[12px] text-muted">Step {i + 1}
                  <input value={copy.points[i] ?? ""} onChange={(e) => { const pts = [...copy.points]; pts[i] = e.target.value; setCopy({ ...copy, points: pts }); }} className={`${inputCls} mt-1`} />
                </label>
              ))}
            </div>
          )}
          {err && <p className="mt-3 rounded-2xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">{err}</p>}
          <div className="mt-4 flex flex-wrap gap-2 border-t border-black/[.06] pt-3">
            {editing
              ? <button type="button" disabled={busy} onClick={() => run(async () => { await savePost(p.id, { layout, copy, captions: caps }); setEditing(false); })} className="h-9 rounded-full bg-ink px-4 text-[13px] font-semibold text-white">Save changes</button>
              : <button type="button" onClick={() => setEditing(true)} className="h-9 rounded-full bg-black/[.05] px-4 text-[13px] font-medium">Edit words</button>}
            {p.status !== "skipped" && p.status !== "posted" && <button type="button" onClick={() => run(() => setPostStatus(p.id, "skipped"))} className="h-9 rounded-full px-3 text-[13px] text-muted">Skip</button>}
            <button type="button" onClick={() => { if (confirm("Delete this post?")) run(() => deletePost(p.id)); }} className="h-9 rounded-full px-3 text-[13px] text-danger">Delete</button>
          </div>
        </div>
      </div>
    </article>
  );
}
