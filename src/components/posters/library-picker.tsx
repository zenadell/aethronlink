"use client";
import { useEffect, useState, useTransition } from "react";
import { libraryBrowse, libraryPicks } from "@/app/dashboard/ai-actions";
import type { LibraryItem } from "@/lib/posters/library";

/** Signature designs: always available, drawn with the seller's own name, logo and photo. */
const SIGNATURES: LibraryItem[] = [
  ["sig-product", "Product card"], ["sig-magazine", "Magazine cover"], ["sig-arch", "Arch"], ["sig-badge", "Price badge"],
  ["sig-duo", "Two photos"], ["sig-statement", "Bold words"], ["sig-minimal", "Minimal"], ["sig-stat", "Big offer"],
  ["sig-steps", "How to order"], ["sig-menu", "Price list / menu"], ["sig-event", "Event"],
].map(([id, name]) => ({ id, name: `Signature · ${name}` })).map((s) => ({ ...s, category: "general", kind: "signature" as const, occasions: [], styles: [], colors: [], description: "", preview: `/api/poster/signature/${s.id}` }));
const CATS = ["fashion", "beauty", "hair", "food", "gadgets", "home", "events", "services", "sale", "general"];

function Tile({ item, chosen, onPick, locked }: { item: LibraryItem; chosen: boolean; onPick: () => void; locked?: boolean }) {
  return (
    <button type="button" onClick={onPick} aria-pressed={chosen} className={`group relative overflow-hidden rounded-[16px] bg-white p-1 text-left transition ${chosen ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-[0_0_0_1px_rgba(17,24,20,.08)] hover:shadow-[0_0_0_1px_rgba(17,24,20,.2)]"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.preview} alt={item.name} loading="lazy" className="aspect-[4/5] w-full rounded-[12px] bg-[#f4f4f1] object-cover" />
      {locked && <span className="absolute left-2.5 top-2.5 rounded-full bg-black/70 px-2 py-0.5 text-[10.5px] font-semibold text-white">🔒 Pro</span>}
      {chosen && <span className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-brand text-white shadow"><svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>}
      <p className="truncate px-1.5 pb-1 pt-1.5 text-[12px] font-medium text-ink-2">{item.name}</p>
    </button>
  );
}

/**
 * The poster library in the Studio: "Best for you" (3 matches for what the seller typed, free) and
 * "Browse all" (every design, with categories and search). Picking costs nothing; credits are used
 * only when the seller presses Make my poster.
 */
export function LibraryPicker({ brief, linkId, chosen, onChoose, pro = true, onLocked }: { brief: string; linkId: string; chosen: LibraryItem | null; onChoose: (i: LibraryItem | null) => void; pro?: boolean; onLocked?: () => void }) {
  const [tab, setTab] = useState<"best" | "signature" | "browse">("best");
  const [picks, setPicks] = useState<LibraryItem[] | null>(null);
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [loading, start] = useTransition();

  // Best for you: re-match shortly after the seller stops typing.
  useEffect(() => {
    const t = setTimeout(() => { libraryPicks({ brief, linkId }).then(setPicks).catch(() => setPicks([])); }, picks ? 700 : 0);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brief, linkId]);

  // Browse: reload when the category or search changes.
  useEffect(() => {
    if (tab !== "browse") return;
    const t = setTimeout(() => start(async () => { const r = await libraryBrowse({ category: cat, q }); setItems(r.items); setTotal(r.total); }), q ? 400 : 0);
    return () => clearTimeout(t);
  }, [tab, cat, q]);
  const more = () => start(async () => { const r = await libraryBrowse({ category: cat, q, skip: items.length }); setItems((xs) => [...xs, ...r.items]); setTotal(r.total); });

  // Library designs need the AI redesign (Pro); on Starter they show a lock and open the Pro offer.
  const lockedFor = (i: LibraryItem) => !pro && i.kind === "library";
  const toggle = (i: LibraryItem) => (lockedFor(i) ? onLocked?.() : onChoose(chosen?.id === i.id ? null : i));

  return (
    <section className="glass-card rounded-[26px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[15px] font-semibold tracking-[-0.01em]">Pick a design</p>
          <p className="text-[12.5px] text-muted">{chosen ? <>Chosen: <b className="font-medium text-ink-2">{chosen.name}</b> · <button type="button" onClick={() => onChoose(null)} className="underline">clear</button></> : "Optional. Choose one you like, or let the agent pick 3 for you."}</p>
        </div>
        <div className="inline-flex rounded-full bg-black/[.05] p-1">
          {(["best", "signature", "browse"] as const).map((t) => <button type="button" key={t} onClick={() => setTab(t)} className={`rounded-full px-3 py-1.5 text-[13px] ${tab === t ? "bg-white font-medium shadow-sm" : "text-muted"}`}>{t === "best" ? "Best for you" : t === "signature" ? "Signature" : "Browse all"}</button>)}
        </div>
      </div>

      {tab === "signature" ? (
        <div className="mt-4">
          <p className="mb-3 text-[12.5px] text-muted">Knotfy&apos;s own design, with your name, logo, photo, price and link. Ready in seconds · 1 credit.</p>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 @2xl:grid-cols-4">{SIGNATURES.map((i) => <Tile key={i.id} item={i} chosen={chosen?.id === i.id} locked={lockedFor(i)} onPick={() => toggle(i)} />)}</div>
        </div>
      ) : tab === "best" ? (
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {/* The Signature product design always fits; library matches fill the other spots. */}
          {picks ? [SIGNATURES[0], ...picks.slice(0, 2)].map((i) => <Tile key={i.id} item={i} chosen={chosen?.id === i.id} locked={lockedFor(i)} onPick={() => toggle(i)} />) : [0, 1, 2].map((n) => <div key={n} className="skel aspect-[4/5]" />)}
        </div>
      ) : (
        <div className="mt-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: sale, christmas, gold, cake…" aria-label="Search designs" className="h-10 min-w-0 flex-1 rounded-full bg-[#f6f6f3] px-4 text-[14px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)]" />
          </div>
          <div className="-mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {["", ...CATS].map((c) => <button type="button" key={c || "all"} onClick={() => setCat(c)} className={`shrink-0 rounded-full px-3 py-1.5 text-[12.5px] capitalize ${cat === c ? "bg-ink font-medium text-white" : "bg-black/[.05] text-ink-2"}`}>{c || "All"}</button>)}
          </div>
          {!q && !cat && <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3 @2xl:grid-cols-4">{SIGNATURES.map((i) => <Tile key={i.id} item={i} chosen={chosen?.id === i.id} locked={lockedFor(i)} onPick={() => toggle(i)} />)}</div>}
          {items.length ? (
            <div className="mt-3 grid max-h-[560px] grid-cols-3 gap-2 overflow-y-auto pr-0.5 sm:gap-3 @2xl:grid-cols-4">
              {items.map((i) => <Tile key={i.id} item={i} chosen={chosen?.id === i.id} locked={lockedFor(i)} onPick={() => toggle(i)} />)}
            </div>
          ) : (q || cat) ? <p className="mt-6 pb-4 text-center text-[13px] text-muted">{loading ? "Loading designs…" : "No designs match that yet."}</p> : null}
          {items.length < total && <button type="button" onClick={more} disabled={loading} className="mt-3 h-10 w-full rounded-full bg-black/[.05] text-[13px] font-medium disabled:opacity-50">{loading ? "Loading…" : `Show more (${total - items.length} left)`}</button>}
        </div>
      )}
    </section>
  );
}
