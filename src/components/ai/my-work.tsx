"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { aiJobStatus, aiPosterPremiumCanUndo, aiPosterPremiumEditStart, aiPosterPremiumUndo, aiSignatureEdit, deleteDraft, studioSaved, type SavedWork } from "@/app/dashboard/ai-actions";
import { SpotMarker, type Spot } from "../posters/spot-marker";
import { useLeftovers } from "../posters/use-leftovers";
import { CopyButton } from "../copy";
import { inputCls } from "../ui";
import { ShareImage } from "../share-image";

const when = (iso: string) => {
  const d = new Date(iso), days = Math.floor((Date.now() - d.getTime()) / 864e5);
  return days === 0 ? `Today, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : days === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/**
 * Studio → My work: every poster, post and reply the seller made, saved so a refresh never loses it.
 * Open a poster to download it or ask for a change; copy any caption or reply again.
 */
export function MyWork({ onGo }: { onGo: (tab: "post" | "poster" | "reply") => void }) {
  const [w, setW] = useState<SavedWork | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [show, setShow] = useState<"posters" | "posts" | "replies">("posters");
  const load = () => studioSaved().then(setW).catch(() => setW({ posters: [], drafts: [] }));
  useEffect(() => { load(); }, []);
  if (!w) return <div className="glass-card grid min-h-[260px] place-items-center rounded-[26px] text-[13.5px] text-muted">Loading your work…</div>;
  const posts = w.drafts.filter((d) => d.kind === "post"), replies = w.drafts.filter((d) => d.kind === "reply");
  const cur = w.posters.find((p) => p.id === open);
  const empty = { posters: ["No posters yet", "poster", "Make a poster"], posts: ["No posts yet", "post", "Write a post"], replies: ["No replies yet", "reply", "Answer a buyer"] }[show] as [string, "post" | "poster" | "reply", string];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {([["posters", `Posters · ${w.posters.length}`], ["posts", `Posts · ${posts.length}`], ["replies", `Replies · ${replies.length}`]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setShow(k)} className={`rounded-full px-3.5 py-1.5 text-[13px] ${show === k ? "bg-ink font-medium text-white" : "bg-white text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.08)]"}`}>{l}</button>
        ))}
      </div>

      {show === "posters" && cur && <PosterOpen key={cur.id + cur.image} p={cur} onClose={() => setOpen(null)} onChanged={(image) => { setW({ ...w, posters: w.posters.map((x) => (x.id === cur.id ? { ...x, image } : x)) }); load(); }} />}

      {(show === "posters" ? w.posters.length : show === "posts" ? posts.length : replies.length) === 0 ? (
        <div className="glass-card grid min-h-[240px] place-items-center rounded-[26px] p-8 text-center">
          <div>
            <p className="font-display text-[18px] font-semibold">{empty[0]}</p>
            <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-muted">Everything you make in the Studio is kept here, so you can come back to it any time.</p>
            <button type="button" onClick={() => onGo(empty[1])} className="mt-4 h-10 rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white">{empty[2]}</button>
          </div>
        </div>
      ) : show === "posters" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {w.posters.map((p) => (
            <button key={p.id} type="button" onClick={() => { setOpen(p.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={`overflow-hidden rounded-[18px] bg-white p-1 text-left transition ${open === p.id ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-[0_0_0_1px_rgba(17,24,20,.08)] hover:shadow-[0_0_0_1px_rgba(17,24,20,.2)]"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image} alt="" loading="lazy" className="aspect-[4/5] w-full rounded-[14px] bg-black/5 object-cover" />
              <span className="flex items-center justify-between gap-2 px-1.5 py-1.5 text-[11.5px] text-muted"><span>{p.kind === "redesign" ? "✦ AI redesign" : "Signature"}</span><span>{when(p.at)}</span></span>
            </button>
          ))}
        </div>
      ) : show === "posts" ? (
        <div className="space-y-3">
          {posts.map((d) => (
            <details key={d.id} className="glass-card group rounded-[22px] p-4 sm:p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                <span className="min-w-0"><span className="block truncate text-[14.5px] font-medium">{d.input || "Post"}</span><span className="text-[12px] text-muted">{d.channel ? `${d.channel} · ` : ""}{when(d.at)}</span></span>
                <span className="shrink-0 text-[12.5px] text-brand group-open:hidden">Open</span>
              </summary>
              <div className="mt-3 space-y-3">
                {d.post?.variants.map((v, i) => (
                  <div key={i} className="rounded-2xl bg-white p-3.5 shadow-[0_0_0_1px_rgba(17,24,20,.06)]">
                    <div className="mb-2 flex items-center justify-between gap-2"><span className="rounded-full bg-[#f1edff] px-2.5 py-1 text-[12px] font-medium text-[#5a3fe0]">{v.hook}</span><CopyButton text={`${v.caption}\n\n${d.post!.hashtags.join(" ")}`} /></div>
                    <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{v.caption}</p>
                  </div>
                ))}
                {d.post?.status && <div className="rounded-2xl bg-white p-3.5 shadow-[0_0_0_1px_rgba(17,24,20,.06)]"><div className="mb-2 flex items-center justify-between"><span className="text-[12.5px] font-medium">WhatsApp Status</span><CopyButton text={d.post.status} /></div><p className="whitespace-pre-wrap text-[13.5px] text-ink-2">{d.post.status}</p></div>}
                <Remove id={d.id} onDone={load} />
              </div>
            </details>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {replies.map((d) => (
            <div key={d.id} className="glass-card rounded-[22px] p-4 sm:p-5">
              <p className="text-[12px] text-muted">The buyer asked · {when(d.at)}</p>
              <p className="mt-1 line-clamp-2 text-[13.5px] text-ink-2">“{d.input}”</p>
              <div className="mt-3 rounded-2xl bg-white p-3.5 shadow-[0_0_0_1px_rgba(17,24,20,.06)]">
                <div className="mb-2 flex items-center justify-between"><span className="text-[12.5px] font-medium">Your reply</span><CopyButton text={d.reply?.reply ?? ""} /></div>
                <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{d.reply?.reply}</p>
              </div>
              <div className="mt-2"><Remove id={d.id} onDone={load} /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Remove({ id, onDone }: { id: string; onDone: () => void }) {
  const [busy, start] = useTransition();
  return <button type="button" disabled={busy} onClick={() => { if (confirm("Remove this from My work?")) start(async () => { await deleteDraft(id); onDone(); }); }} className="text-[12.5px] text-muted hover:text-danger">Remove</button>;
}

/** One saved poster, opened: download it or ask for a change (1 credit, like in the Studio). */
function PosterOpen({ p, onClose, onChanged }: { p: SavedWork["posters"][number]; onClose: () => void; onChanged: (image: string) => void }) {
  const [ask, setAsk] = useState("");
  const [err, setErr] = useState<{ text: string; upgrade?: boolean } | null>(null);
  const [busy, start] = useTransition();
  const ai = p.kind === "redesign";
  const [marking, setMarking] = useState(false);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const askRef = useRef<HTMLInputElement>(null);
  const old = useLeftovers(ai ? p.id : null, p.image, onChanged);
  useEffect(() => { if (ai) aiPosterPremiumCanUndo({ id: p.id }).then(setCanUndo).catch(() => null); }, [ai, p.id]);
  const needSpot = marking && !spot;
  const undo = () => { setErr(null); start(async () => {
    const r = await aiPosterPremiumUndo({ id: p.id });
    if (!r.ok) { setErr({ text: r.error }); setCanUndo(false); return; }
    onChanged(r.image);
  }); };
  const change = () => { if (!ask.trim()) return; setErr(null); start(async () => {
    if (p.kind === "signature") {
      const r = await aiSignatureEdit({ id: p.id, request: ask });
      if (!r.ok) { setErr({ text: r.error, upgrade: r.upgrade }); return; }
      setAsk(""); onChanged(r.image);
    } else {
      const s = await aiPosterPremiumEditStart({ id: p.id, request: ask, box: marking ? spot : null });
      if (!s.ok) { setErr({ text: s.error, upgrade: s.upgrade }); return; }
      for (let i = 0; i < 90; i++) {
        await new Promise((ok) => setTimeout(ok, 4000));
        const st = await aiJobStatus(s.jobId).catch(() => null);
        if (st?.status === "done") { if (!st.ok) setErr({ text: st.error, upgrade: st.upgrade }); else { setAsk(""); onChanged(st.image); } return; }
      }
      setErr({ text: "This is taking unusually long. Check back in a minute." });
    }
  }); };
  return (
    <div className="glass-card rounded-[26px] p-4 sm:p-5">
      <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,300px)] md:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <SpotMarker src={p.image} alt="Your poster" busy={busy || old.removing} highlight={old.boxes} marking={marking} spot={spot} onSpot={(s) => { setSpot(s); if (s) setTimeout(() => askRef.current?.focus(), 50); }} />
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-2"><p className="text-[14px] font-semibold">{p.kind === "redesign" ? "✦ AI redesign" : "Signature poster"}</p><button type="button" onClick={onClose} className="text-[13px] text-muted">Close</button></div>
          <div className="flex flex-wrap gap-2">
            <ShareImage src={p.image} filename="knotfy-poster.png" label="Share poster" className="h-11 flex-1 rounded-full bg-brand text-[14px] font-semibold text-white disabled:opacity-60" />
            <a href={`${p.image}?download=1`} className="grid h-11 flex-1 place-items-center rounded-full bg-black/[.06] text-[14px] font-semibold text-ink">Download</a>
          </div>
          {(old.items.length > 0 || old.error) && (
            <div className="rounded-2xl bg-warn-soft px-3.5 py-3 text-[13px] text-warn">
              {old.items.length > 0 && <p>The old design&apos;s logo is still on your poster (in the orange box). We&apos;ll remove it for you at no cost.</p>}
              {old.error && <p className="mt-1">{old.error}</p>}
              {old.items.length > 0 && <button type="button" onClick={old.remove} disabled={old.removing || busy} className="mt-2 h-10 rounded-full bg-ink px-4 text-[13.5px] font-semibold text-white disabled:opacity-60">{old.removing ? "Removing it… about a minute" : "Remove it · free"}</button>}
            </div>
          )}
          <p className="text-[13px] font-medium">Change anything <span className="font-normal text-muted">· 1 credit</span></p>
          {ai && (
            <div className="grid grid-cols-2 gap-1 rounded-full bg-black/[.05] p-1 text-[13px] font-semibold" role="group" aria-label="What to change">
              <button type="button" onClick={() => { setMarking(false); setSpot(null); }} aria-pressed={!marking} className={`h-9 rounded-full ${!marking ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Whole poster</button>
              <button type="button" onClick={() => { setMarking(true); setSpot(null); }} aria-pressed={marking} className={`h-9 rounded-full ${marking ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Just one spot</button>
            </div>
          )}
          {marking && <p className="text-[12.5px] text-muted">{spot ? "Now say what to do there. Everything outside the green box stays exactly as it is." : "Drag over the part of the poster you want changed."}{spot && <button type="button" onClick={() => setSpot(null)} className="ml-1 underline">Mark again</button>}</p>}
          <form onSubmit={(e) => { e.preventDefault(); change(); }} className="flex gap-2">
            <input ref={askRef} value={ask} onChange={(e) => setAsk(e.target.value)} disabled={needSpot} placeholder={marking ? "e.g. remove this, or make it red" : "e.g. make the price bigger"} aria-label="Ask for a change" className={`${inputCls} min-w-0 flex-1 disabled:opacity-50`} />
            <button disabled={busy || !ask.trim() || needSpot} className="h-12 shrink-0 rounded-full bg-ink px-4 text-[14px] font-medium text-white disabled:opacity-40">{busy ? "…" : "Send"}</button>
          </form>
          {ai && canUndo && !busy && <button type="button" onClick={undo} className="self-start text-[13px] font-medium text-ink-2 underline">Undo the last change · free</button>}
          {busy && <p className="text-[12.5px] text-muted">{p.kind === "redesign" ? "The AI is making your change (about 1–2 minutes)…" : "Making your change…"}</p>}
          {err && <p className="rounded-2xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">{err.text} {err.upgrade && <Link href="/dashboard/billing" className="font-medium underline">See plans</Link>}</p>}
        </div>
      </div>
    </div>
  );
}
