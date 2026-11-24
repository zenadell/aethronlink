"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { aiPosterDesign, aiPosterEdit, savePoster } from "@/app/dashboard/ai-actions";
import { buyPosterPack } from "@/app/dashboard/studio/credits/actions";
import { SIZES, type PosterDoc, type SizeKey } from "@/lib/posters/schema";
import { CopyButton } from "../copy";
import { inputCls, Label } from "../ui";
import { downloadPoster, PosterView } from "./poster-view";
import { PremiumRedesign } from "./premium-redesign";
import { LibraryPicker } from "./library-picker";
import { SignatureResult } from "./signature-result";
import { StatusSheet } from "../status-sheet";
import { ProUpsell } from "./pro-upsell";
import type { LibraryItem } from "@/lib/posters/library";

type Ch = { value: string; label: string; key: string; url: string };
type Photos = Record<string, { photos: string[]; logo: string | null }>;
type Design = Extract<Awaited<ReturnType<typeof aiPosterDesign>>, { ok: true }>["data"];
const CHIPS = ["Make the background red", "Move the price to the top", "Use my second photo", "Remove the badge"];
const LETTERING_CHIP = "Match the original lettering";

export type PosterCredits = { left: number; allowance: number; packs: { id: string; credits: number; price: number; label: string }[]; justPaid: boolean; adminPreview: boolean; comingSoon: boolean; sellerView: boolean; premium: boolean; pro: boolean; showcase: { pro: string; starter: string } | null };
const naira = (kobo: number) => "₦" + (kobo / 100).toLocaleString("en");

/** Shown when the seller is out of poster credits: packs never expire, and are used after the monthly allowance. */
function PackOffer({ packs }: { packs: PosterCredits["packs"] }) {
  return (
    <div className="rounded-[22px] bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.08)]">
      <p className="text-[14px] font-semibold">Get more poster credits</p>
      <p className="mt-0.5 text-[12.5px] text-muted">1 credit = one design or one change. Packs never expire. <Link href="/dashboard/billing" className="font-medium text-brand">Or upgrade</Link> for more every month.</p>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {packs.map((p) => (
          <form key={p.id} action={buyPosterPack}>
            <input type="hidden" name="pack" value={p.id} />
            <button className="w-full rounded-2xl bg-[#f6f6f3] px-3 py-3 text-left transition hover:bg-[#efeee9]">
              <span className="block text-[15px] font-semibold">{p.credits} credits · {naira(p.price)}</span>
              <span className="block text-[12px] text-muted">{p.label}</span>
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}

/** What sellers see while the poster maker is switched off in admin. */
function ComingSoon({ sellerView }: { sellerView: boolean }) {
  return (
    <div className="space-y-4">
      {sellerView && <p className="rounded-2xl bg-[#eef5ff] px-4 py-3 text-sm text-[#0a6fd6]">This is what sellers see while posters are switched off. <Link href="/dashboard/studio?tab=poster" className="font-semibold underline">Back to admin view</Link></p>}
      <div className="glass-card relative overflow-hidden rounded-[26px] px-6 py-14 text-center sm:px-10 sm:py-20">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-[20px] bg-ink text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,.45)]">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M4 15l4.5-4.5a1.5 1.5 0 0 1 2.1 0L16 16" /><path d="M14 14l1.5-1.5a1.5 1.5 0 0 1 2.1 0L20 15" /><circle cx="15.5" cy="7.5" r="1.4" /></svg>
        </div>
        <p className="mt-6 text-[12px] font-semibold uppercase tracking-[.14em] text-brand">Coming soon</p>
        <h2 className="mx-auto mt-2 max-w-md text-[26px] font-semibold leading-tight tracking-[-.02em] sm:text-[30px]">Posters that look like a designer made them</h2>
        <p className="mx-auto mt-3 max-w-md text-[14.5px] leading-relaxed text-muted">Pick a pro design, and your agent fills it with your products, prices and tracked link, ready for Status, Instagram and flyers. We&apos;re putting the finishing touches on it.</p>
        <div className="mx-auto mt-8 grid max-w-lg grid-cols-1 gap-2 text-left sm:grid-cols-3">
          {["Pro designs, your details", "Change anything by asking", "Every poster tracked"].map((t) => (
            <div key={t} className="rounded-2xl bg-[#f6f6f3] px-4 py-3 text-[13px] font-medium text-ink-2">{t}</div>
          ))}
        </div>
        <p className="mt-8 text-[13px] text-faint">Meanwhile, <span className="font-medium text-ink-2">Write a post</span> makes captions with your tracked link.</p>
      </div>
    </div>
  );
}

export function PosterTab({ channels, initialChannel, photosByLink, hasTemplates, credits, onUsed }: { channels: Ch[]; initialChannel: string; photosByLink: Photos; hasTemplates: boolean; credits: PosterCredits; onUsed: (n: number) => void }) {
  const router = useRouter();
  const [channel, setChannel] = useState(initialChannel);
  const [lang, setLang] = useState<"english" | "pidgin">("english");
  const linkId = channel.split(":")[0];
  const lib = photosByLink[linkId] ?? { photos: [], logo: null };
  const [order, setOrder] = useState<string[]>([]);
  const [design, setDesign] = useState<Design | null>(null);
  const [error, setError] = useState<{ text: string; upgrade?: boolean } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pick, setPick] = useState(0);
  const [docs, setDocs] = useState<PosterDoc[][]>([]); // undo stack per option; last = current
  const [size, setSize] = useState<SizeKey | null>(null);
  const [ask, setAsk] = useState("");
  const [chat, setChat] = useState<{ who: "you" | "ai"; text: string }[]>([]);
  const [creditsLeft, setCreditsLeft] = useState(credits.left);
  const [busy, start] = useTransition();
  const [editing, startEdit] = useTransition();
  const [working, setWorking] = useState<"download" | "boost" | null>(null);
  const [form, setForm] = useState({ brief: "", price: "", oldPrice: "" });
  // A design picked from the library: layered ones are filled in (1 credit); library originals get the AI redesign (2).
  const [chosen, setChosen] = useState<LibraryItem | null>(null);
  const [premium, setPremium] = useState<{ id: string; run: number } | null>(null);
  const [signature, setSignature] = useState<{ form: FormData; run: number; mode: "one" | "three" } | null>(null);
  // Starter: show what Pro's AI redesign makes, once per visit after their first poster, or when they tap a Pro design.
  const [upsell, setUpsell] = useState<{ mine: string | null } | null>(null);
  const offerPro = (mine: string | null) => {
    if (credits.pro || !credits.premium) return;
    try { if (sessionStorage.getItem("kn-pro-upsell")) return; sessionStorage.setItem("kn-pro-upsell", "1"); } catch { /* show it */ }
    setTimeout(() => setUpsell({ mine }), 900);
  };
  const results = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [chat, editing]);
  // On stacked layouts (phone, small laptop) bring the posters into view when they arrive.
  useEffect(() => { if (design && results.current && results.current.getBoundingClientRect().top > window.innerHeight * 0.6) results.current.scrollIntoView({ behavior: "smooth", block: "start" }); }, [design]);

  const opt = design?.options[pick];
  const stack = docs[pick] ?? [];
  const doc = stack[stack.length - 1];
  const sz: SizeKey = size && opt?.sizes.includes(size) ? size : doc?.size ?? "square";

  const toggle = (id: string) => setOrder((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const submit = (fd: FormData) => {
    setError(null); setNote(null);
    // Signature designs: the one picked, or three for the seller to choose from (nothing picked).
    if (!chosen || chosen.kind === "signature") {
      fd.set("channel", channel); fd.set("lang", lang); fd.set("photos", order.join(","));
      if (chosen) fd.set("signature", chosen.id);
      setDesign(null); setPremium(null); setSignature((p) => ({ form: fd, run: (p?.run ?? 0) + 1, mode: chosen ? "one" : "three" }));
      results.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setSignature(null);
    if (chosen?.kind === "library") {
      setDesign(null); setPremium((p) => ({ id: chosen.id, run: (p?.run ?? 0) + 1 }));
      results.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setPremium(null);
    fd.set("channel", channel); fd.set("lang", lang); fd.set("photos", order.join(","));
    if (chosen) fd.set("template", chosen.id);
    start(async () => {
      const r = await aiPosterDesign(fd);
      if (!r.ok) { setError({ text: r.error, upgrade: r.upgrade }); return; }
      if (r.left !== null) onUsed(r.left);
      setNote(r.note ?? null);
      setCreditsLeft(r.data.creditsLeft);
      setDesign(r.data); setDocs(r.data.options.map((o) => [o.doc])); setPick(0); setSize(null); setChat([]);
    });
  };
  const edit = (request: string) => {
    if (!doc || !design || !request.trim()) return;
    setChat((c) => [...c, { who: "you", text: request }]); setAsk("");
    startEdit(async () => {
      const r = await aiPosterEdit({ doc, request, linkId: design.ctx.linkId, photos: design.ctx.photos, size: sz });
      if (r.ok) setCreditsLeft(r.data.creditsLeft);
      if (!r.ok) { setChat((c) => [...c, { who: "ai", text: r.error }]); return; }
      if (r.left !== null) onUsed(r.left);
      if (r.data.applied) setDocs((d) => d.map((s, i) => (i === pick ? [...s.slice(-29), r.data.doc] : s)));
      setChat((c) => [...c, { who: "ai", text: r.data.reply + (r.note ? ` (${r.note})` : "") }]);
    });
  };
  const undo = () => setDocs((d) => d.map((s, i) => (i === pick && s.length > 1 ? s.slice(0, -1) : s)));
  const download = async () => { if (!doc) return; setWorking("download"); try { await downloadPoster(doc, sz, `knotfy-${(opt?.name ?? "poster").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`); } finally { setWorking(null); } };
  const boost = async () => {
    if (!doc || !design) return;
    setWorking("boost");
    const r = await savePoster({ doc, size: sz, caption: design.caption, templateId: opt?.templateId });
    if (r.ok) router.push(`/dashboard/promote?poster=${r.id}#boost`); else setWorking(null);
  };

  if (credits.comingSoon) return <ComingSoon sellerView={credits.sellerView} />;
  if (!channels.length) return <div className="glass-card rounded-[26px] p-10 text-center"><p className="font-medium">Add a channel first</p><p className="mt-1 text-sm text-muted">Posters carry a tracked link for the place you&apos;ll post them.</p><Link href="/dashboard/links" className="mt-4 inline-block text-sm font-medium text-brand">Go to links →</Link></div>;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
      <form action={submit} className="glass-card h-fit space-y-5 rounded-[26px] p-5 sm:p-6">
        <div>
          <Label htmlFor="pchannel">Where will you post it?</Label>
          <select id="pchannel" value={channel} onChange={(e) => { setChannel(e.target.value); setOrder([]); }} className={inputCls}>
            {channels.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <p className="mt-1.5 truncate font-mono text-[11.5px] text-muted">Link: {channels.find((c) => c.value === channel)?.url}</p>
        </div>
        <div>
          <Label htmlFor="brief">What&apos;s the post about?</Label>
          <textarea id="brief" name="brief" rows={3} required value={form.brief} onChange={(e) => setForm({ ...form, brief: e.target.value })} placeholder="New leather totes just landed, handmade in Lagos, fits a laptop" className={`${inputCls} h-auto resize-none py-3`} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label htmlFor="pprice" hint="optional">Price</Label><input id="pprice" name="price" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="25,000" className={inputCls} /></div>
          <div><Label htmlFor="pold" hint="if on sale">Old price</Label><input id="pold" name="oldPrice" inputMode="decimal" value={form.oldPrice} onChange={(e) => setForm({ ...form, oldPrice: e.target.value })} placeholder="32,000" className={inputCls} /></div>
        </div>
        <div>
          <Label hint={lib.photos.length ? "tap to choose order" : undefined}>Your photos</Label>
          {lib.photos.length ? (
            <div className="flex flex-wrap gap-2">
              {lib.photos.map((id) => {
                const n = order.indexOf(id);
                return (
                  <button type="button" key={id} onClick={() => toggle(id)} aria-label={n >= 0 ? `Photo ${n + 1}` : "Use this photo"} className={`relative h-14 w-14 overflow-hidden rounded-[14px] ${n >= 0 ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-[0_0_0_1px_rgba(0,0,0,.1)]"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photo/${id}`} alt="" className="h-full w-full object-cover" />
                    {n >= 0 && <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-brand text-[11px] font-semibold text-white">{n + 1}</span>}
                  </button>
                );
              })}
            </div>
          ) : null}
          {lib.photos.length > 0 && credits.premium && <p className="mt-2 text-[12px] text-muted">{order.length ? "The AI redesign puts photo 1 in place of the design's main picture." : "No photo chosen: the AI redesign keeps the design's own picture and changes only the words, name, logo and link."}</p>}
          {!lib.photos.length && <p className="rounded-2xl bg-[#f6f6f3] p-3 text-[12.5px] text-muted">No product photos yet. <Link href="/dashboard/profile" className="font-medium text-brand">Add photos to your profile</Link> and they&apos;ll appear on your posters.</p>}
        </div>
        <div>
          <Label>Words on the poster</Label>
          <div className="inline-flex rounded-full bg-black/[.05] p-1">
            {(["english", "pidgin"] as const).map((l) => <button type="button" key={l} onClick={() => setLang(l)} className={`rounded-full px-4 py-1.5 text-[13px] ${lang === l ? "bg-white font-medium shadow-sm" : "text-muted"}`}>{l === "english" ? "English" : "Pidgin"}</button>)}
          </div>
        </div>
        <button type="submit" disabled={busy || !hasTemplates} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[15px] font-semibold text-white transition active:scale-[.98] disabled:opacity-50">
          {busy ? "Designing…" : chosen ? "Make my poster" : "Design 3 posters"}
        </button>
        <p className="text-center text-[12px] text-faint">{!hasTemplates ? "Poster designs are coming soon." : chosen?.kind === "library" ? `The AI remakes “${chosen.name}” for you: 2 poster credits, about 1–2 minutes. ${creditsLeft} left.` : chosen?.kind === "signature" ? `${chosen.name.replace("Signature · ", "Signature design: ")}, with your name and photo. 1 poster credit, ready in seconds. ${creditsLeft} left.` : `3 designs in different colours, ready in seconds. 1 poster credit; each change 1 more. ${creditsLeft} left.`}</p>
      </form>

      <div ref={results} className="@container min-w-0 scroll-mt-4 space-y-4">
        {credits.adminPreview && <p className="rounded-2xl bg-[#eef5ff] px-4 py-3 text-sm text-[#0a6fd6]">Admin preview: the poster maker is switched off for sellers, who see &ldquo;coming soon&rdquo;. Switch it on in Admin → Posters. <Link href="/dashboard/studio?tab=poster&as=seller" className="font-semibold underline">See what sellers see</Link></p>}
        {credits.justPaid && <p className="rounded-2xl bg-brand-soft px-4 py-3 text-sm text-brand">Payment received. Your poster credits are ready.</p>}
        {error && <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">{error.text}</p>}
        {hasTemplates && (creditsLeft <= 0 || error?.upgrade) && <PackOffer packs={credits.packs} />}
        {hasTemplates && <LibraryPicker brief={form.brief} linkId={linkId} chosen={chosen} pro={credits.pro} onLocked={() => setUpsell({ mine: null })} onChoose={setChosen} />}
        <ProUpsell open={!!upsell} mine={upsell?.mine} showcase={credits.showcase} onClose={() => setUpsell(null)} />
        {premium && <PremiumRedesign key={`${premium.id}-${premium.run}`} auto templateId={premium.id} linkId={linkId} brief={form.brief} price={form.price} photoId={order[0] ?? null} creditsLeft={creditsLeft} onCredits={setCreditsLeft} />}
        {signature && <SignatureResult key={signature.run} form={signature.form} mode={signature.mode} onDone={offerPro} creditsLeft={creditsLeft} onCredits={setCreditsLeft} />}
        <StatusSheet open={busy} state="working" onClose={() => {}} title="Designing your posters…" body="Your agent is picking designs and writing your words." />
        {premium || signature ? null : busy ? (
          <div className="grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="skel aspect-square" />)}</div>
        ) : !design || !opt || !doc ? (
          <div className="glass-card grid min-h-[260px] place-items-center rounded-[26px] p-10 text-center">
            <div>
              <p className="font-display text-[19px] font-semibold">Your poster appears here</p>
              <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-muted">Describe the post, then pick a design above, or press Design 3 posters and your agent picks for you. Then just say what to change.</p>
            </div>
          </div>
        ) : (
          <>
            {note && <p className="rounded-xl bg-warn-soft px-3 py-2 text-[12.5px] text-warn">{note} <Link href="/dashboard/billing" className="font-medium underline">Upgrade</Link></p>}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {design.options.map((o, i) => (
                <button key={o.templateId} onClick={() => { if (i !== pick) { setPick(i); setSize(null); setChat([]); } }} className={`overflow-hidden rounded-[16px] bg-white p-1 text-left transition ${pick === i ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-[0_0_0_1px_rgba(17,24,20,.08)] hover:shadow-[0_0_0_1px_rgba(17,24,20,.18)]"}`}>
                  <PosterView doc={(docs[i] ?? [o.doc])[(docs[i] ?? [o.doc]).length - 1]} scale={0.3} className="!rounded-[12px] !shadow-none" />
                  <p className="truncate px-1.5 pb-1 pt-1.5 text-[11.5px] text-muted">{o.why || o.name}</p>
                </button>
              ))}
            </div>

            {credits.premium && <PremiumRedesign key={opt.templateId} templateId={opt.templateId} linkId={design.ctx.linkId} brief={form.brief} price={form.price} photoId={order[0] ?? null} creditsLeft={creditsLeft} onCredits={setCreditsLeft} />}

            <div className="glass-card rounded-[26px] p-4 sm:p-5">
              <div className="grid gap-5 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
                <div className="min-w-0">
                  <PosterView doc={doc} size={sz} scale={0.55} />
                  {opt.sizes.length > 1 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {opt.sizes.map((s) => <button key={s} onClick={() => setSize(s)} className={`rounded-full px-3 py-1 text-[12.5px] ${sz === s ? "bg-ink text-white" : "bg-black/[.05] text-ink-2"}`}>{SIZES[s].label}</button>)}
                    </div>
                  )}
                </div>
                <div className="flex min-w-0 flex-col gap-3">
                  <div className="flex items-baseline justify-between gap-2"><p className="text-[14px] font-semibold">Change anything</p><span className="text-[11.5px] text-muted">{creditsLeft} credit{creditsLeft === 1 ? "" : "s"} left</span></div>
                  <div className="flex flex-wrap gap-1.5">
                    {doc.layers.some((l) => l.type === "text" && l.lettering && !l.hidden) && (
                      <button type="button" disabled={editing} onClick={() => edit(LETTERING_CHIP)} title="Repaints the headline in the original drawn style (5 AI actions)" className="rounded-full bg-gradient-to-r from-[#7b61ff] to-[#0a84ff] px-3 py-1.5 text-[12.5px] font-medium text-white disabled:opacity-50">✦ {LETTERING_CHIP}</button>
                    )}
                    {CHIPS.map((c) => <button key={c} type="button" disabled={editing} onClick={() => edit(c)} className="rounded-full bg-[#f1edff] px-3 py-1.5 text-[12.5px] text-[#5a3fe0] disabled:opacity-50">{c}</button>)}
                  </div>
                  {chat.length > 0 && (
                    <div ref={log} className="max-h-44 space-y-1.5 overflow-y-auto rounded-2xl bg-[#f6f6f3] p-2.5 text-[13px]">
                      {chat.slice(-8).map((m, i) => <p key={i} className={m.who === "you" ? "text-right text-ink" : "text-ink-2"}><span className={`inline-block rounded-2xl px-3 py-1.5 ${m.who === "you" ? "bg-white shadow-[0_0_0_1px_rgba(0,0,0,.06)]" : ""}`}>{m.text}</span></p>)}
                      {editing && <p className="text-muted">Working on it…</p>}
                    </div>
                  )}
                  <form onSubmit={(e) => { e.preventDefault(); edit(ask); }} className="flex gap-2">
                    <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="e.g. make the price bigger" aria-label="Ask for a change" className={`${inputCls} min-w-0 flex-1`} />
                    <button disabled={editing || !ask.trim()} className="h-12 shrink-0 rounded-full bg-ink px-4 text-[14px] font-medium text-white disabled:opacity-40">{editing ? "…" : "Send"}</button>
                  </form>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={undo} disabled={stack.length < 2 || editing} className="h-10 rounded-full bg-white text-[13px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.1)] disabled:opacity-40">Undo</button>
                    <button onClick={download} disabled={!!working} className="h-10 rounded-full bg-brand text-[13px] font-semibold text-white disabled:opacity-50">{working === "download" ? "Preparing…" : "Download PNG"}</button>
                  </div>
                  <button onClick={boost} disabled={!!working} className="h-10 rounded-full bg-white text-[13px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.1)] disabled:opacity-50">{working === "boost" ? "Opening Boost…" : "Use as a Boost ad"}</button>
                </div>
              </div>
            </div>

            <div className="glass-card rounded-[22px] p-5">
              <div className="mb-3 flex items-center justify-between gap-3"><span className="text-[13px] font-medium">Caption with your tracked link</span><CopyButton text={design.caption} label="Copy caption" /></div>
              <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed text-ink">{design.caption}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
