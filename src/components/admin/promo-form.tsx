"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { promoDesignChoices, savePromo } from "@/app/admin/promos/actions";
import { inputCls } from "../ui";

export type PromoRow = { id: string; title: string; body: string; ctaLabel: string; ctaHref: string; audience: string; delaySec: number; endsAt: string; hasImage: boolean; v: number };
const ACCENTS: [string, string][] = [["emerald", "#00c46a"], ["gold", "#d9b45f"], ["rose", "#ff7a95"], ["royal", "#3b63e6"], ["sunset", "#ff8f45"], ["violet", "#9b6cff"], ["ocean", "#1f6bff"], ["plum", "#6c2bd9"]];
const LINKS: [string, string][] = [["/pricing", "Pricing"], ["/signup", "Sign up"], ["/dashboard/billing", "Upgrade (seller's billing)"], ["/dashboard/referrals", "Refer & earn"], ["/dashboard/studio", "Studio"]];

async function toJpeg(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.88);
  } finally { URL.revokeObjectURL(url); }
}

/** Create or edit one offer pop-up. The poster is made by Knotfy's own renderer, or uploaded. */
export function PromoForm({ p, onDone }: { p?: PromoRow; onDone?: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<"make" | "designer" | "upload" | "keep" | "none">(p?.hasImage ? "keep" : "designer");
  const [choices, setChoices] = useState<string[] | null>(null);
  const [tpl, setTpl] = useState("");
  const [title, setTitle] = useState(p?.title ?? "");
  const [bodyText, setBodyText] = useState(p?.body ?? "");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (mode === "designer") loadChoices(); }, []);
  const loadChoices = () => { setChoices(null); promoDesignChoices(`${title} ${bodyText}`).then(setChoices).catch(() => setChoices([])); };
  const [accent, setAccent] = useState("emerald");
  const [upload, setUpload] = useState("");
  const [href, setHref] = useState(p?.ctaHref ?? "/pricing");
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const chip = (on: boolean) => `rounded-full px-3.5 py-1.5 text-[13px] ${on ? "bg-ink font-medium text-white" : "bg-black/[.05] text-ink-2"}`;
  return (
    <form className="grid gap-3" action={(fd) => start(async () => {
      setErr(null); fd.set("imageMode", mode); fd.set("accent", accent); fd.set("upload", upload); fd.set("ctaHref", href); fd.set("templateId", tpl);
      const r = await savePromo(fd);
      if (!r.ok) { setErr(r.error); return; }
      router.refresh(); onDone?.();
    })}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[12px] text-muted">Title (big words on the poster)<input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="Christmas offer: 2 months free" className={`${inputCls} mt-1`} /></label>
        <label className="text-[12px] text-muted">Small line above the title<input name="kicker" maxLength={24} placeholder="CHRISTMAS SALE" className={`${inputCls} mt-1`} /></label>
      </div>
      <label className="text-[12px] text-muted">Message<textarea name="body" value={bodyText} onChange={(e) => setBodyText(e.target.value)} maxLength={160} rows={2} placeholder="Pay for a yearly plan before 31 December and get 2 extra months." className={`${inputCls} mt-1 h-auto resize-none py-3`} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[12px] text-muted">Button text<input name="ctaLabel" defaultValue={p?.ctaLabel ?? "View offer"} maxLength={24} className={`${inputCls} mt-1`} /></label>
        <div className="text-[12px] text-muted">Button goes to
          <div className="mt-1 flex flex-wrap gap-1.5">{LINKS.map(([v, l]) => <button key={v} type="button" onClick={() => setHref(v)} className={chip(href === v)}>{l}</button>)}</div>
          <input value={href} onChange={(e) => setHref(e.target.value)} aria-label="Or any link" placeholder="or any https:// link" className={`${inputCls} mt-1.5`} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-[12px] text-muted">Show to
          <select name="audience" defaultValue={p?.audience ?? "both"} className={`${inputCls} mt-1`}><option value="both">Website visitors and sellers</option><option value="site">Website visitors only</option><option value="dashboard">Sellers in their dashboard</option></select>
        </label>
        <label className="text-[12px] text-muted">Seconds before it shows<input name="delaySec" type="number" min={1} max={120} defaultValue={p?.delaySec ?? 4} className={`${inputCls} mt-1`} /></label>
        <label className="text-[12px] text-muted">Ends on (optional)<input name="endsAt" type="date" defaultValue={p?.endsAt} className={`${inputCls} mt-1`} /></label>
      </div>
      <div className="rounded-2xl bg-[#f6f6f3] p-3.5">
        <p className="text-[12.5px] font-medium">Poster</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {p?.hasImage && <button type="button" onClick={() => setMode("keep")} className={chip(mode === "keep")}>Keep current</button>}
          <button type="button" onClick={() => { setMode("designer"); if (!choices) loadChoices(); }} className={chip(mode === "designer")}>✦ Designer poster from the library</button>
          <button type="button" onClick={() => setMode("make")} className={chip(mode === "make")}>Quick Signature design</button>
          <button type="button" onClick={() => setMode("upload")} className={chip(mode === "upload")}>Upload my own</button>
          <button type="button" onClick={() => setMode("none")} className={chip(mode === "none")}>No poster, text only</button>
        </div>
        {mode === "designer" && (
          <div className="mt-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[12px] text-muted">Pick a design. The image engine remakes it with your offer&apos;s words, Knotfy&apos;s logo and knotfy.com (about 1–2 minutes, uses image-engine credit).</p><button type="button" onClick={loadChoices} className="text-[12.5px] font-medium text-brand">{choices ? "Suggest others" : "Show designs"}</button></div>
            {choices === null ? <p className="mt-2 text-[12.5px] text-muted">Finding designs that suit this offer…</p> : choices.length === 0 ? <p className="mt-2 text-[12.5px] text-warn">No library designs found.</p> : (
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {choices.map((id) => (
                  <button key={id} type="button" onClick={() => setTpl(id)} className={`overflow-hidden rounded-[12px] bg-white p-0.5 ${tpl === id ? "shadow-[0_0_0_2.5px_var(--brand)]" : "shadow-[0_0_0_1px_rgba(0,0,0,.08)]"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/poster/thumb/${id}`} alt="" loading="lazy" className="aspect-[4/5] w-full rounded-[10px] object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {mode === "make" && <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-[12px] text-muted">Colour</span>{ACCENTS.map(([k, c]) => <button key={k} type="button" aria-label={k} onClick={() => setAccent(k)} className={`h-7 w-7 rounded-full ${accent === k ? "ring-2 ring-ink ring-offset-2" : "ring-1 ring-black/10"}`} style={{ background: c }} />)}<span className="text-[12px] text-muted">· uses the title, small line, message and button text</span></div>}
        {mode === "upload" && <input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setUpload(await toJpeg(f)); }} className="mt-3 block text-[13px]" />}
        {mode === "upload" && <p className="mt-1 text-[11.5px] text-muted">Best as a tall 4:5 poster (1080 × 1350).</p>}
      </div>
      {err && <p className="text-[13px] text-warn">{err}</p>}
      <button disabled={busy} className="h-11 rounded-full bg-ink text-[14px] font-semibold text-white disabled:opacity-50">{busy ? (mode === "make" ? "Making the poster…" : "Saving…") : mode === "designer" ? (p ? "Save and design" : "Create and design") : p ? "Save changes" : "Create offer"}</button>
    </form>
  );
}

export function EditPromo({ p }: { p: PromoRow }) {
  const [open, setOpen] = useState(false);
  return open ? <div className="mt-3 rounded-2xl bg-white p-4 shadow-[0_0_0_1px_rgba(0,0,0,.07)]"><PromoForm p={p} onDone={() => setOpen(false)} /><button type="button" onClick={() => setOpen(false)} className="mt-2 text-[13px] text-muted">Cancel</button></div>
    : <button type="button" onClick={() => setOpen(true)} className="h-9 rounded-full bg-black/[.05] px-4 text-[13px] font-medium">Edit</button>;
}

/** While a designer poster is being made: a note, and the page refreshes itself until it's done. */
export function DesignStatus({ state, error }: { state: string; error: string }) {
  const router = useRouter();
  useEffect(() => {
    if (state !== "working") return;
    const t = setInterval(() => router.refresh(), 6000);
    return () => clearInterval(t);
  }, [state, router]);
  if (state === "working") return <p className="mt-2 rounded-xl bg-[#eef3ff] px-3 py-2 text-[12.5px] text-[#2949c9]">✦ Designing the poster from the library… about 1–2 minutes. This updates by itself.</p>;
  if (state === "failed") return <p className="mt-2 rounded-xl bg-warn-soft px-3 py-2 text-[12.5px] text-warn">The designer poster didn&apos;t work: {error || "unknown error"}. Edit to try again or pick another design.</p>;
  return null;
}
