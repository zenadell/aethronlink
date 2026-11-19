"use client";
import Link from "next/link";
import { useActionState, useMemo, useState, useTransition } from "react";
import { aiBoostCopy, createBoost, type PromoteState } from "@/app/dashboard/promote/actions";
import { inputCls } from "../ui";

type L = { id: string; title: string; city: string; img: string; trust: boolean };
const PRESETS = [500000, 1000000, 2500000, 5000000];
const FEE = 0.15;
const naira = (k: number) => "₦" + Math.round(k / 100).toLocaleString("en");
const est = (adKobo: number) => { const n = adKobo / 100; return { reach: [Math.round((n / 25) * 600), Math.round((n / 8) * 600)], taps: [Math.round(n / 180), Math.round(n / 60)] }; };
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

type Poster = { id: string; url: string; caption: string } | null;

export function BoostBuilder({ links, defaultCity, poster: initialPoster = null }: { links: L[]; defaultCity: string; poster?: Poster }) {
  const [poster, setPoster] = useState<Poster>(initialPoster);
  const [state, action, pending] = useActionState<PromoteState, FormData>(createBoost, undefined);
  const [linkId, setLinkId] = useState(links[0]?.id ?? "");
  const [total, setTotal] = useState(1000000);
  const [custom, setCustom] = useState("");
  const [days, setDays] = useState(7);
  const [cities, setCities] = useState(defaultCity);
  const [audience, setAudience] = useState("");
  const [offer, setOffer] = useState("");
  const [headline, setHeadline] = useState("");
  const [caption, setCaption] = useState(() => (initialPoster?.caption ?? "").split("\n").filter((line) => !/^\s*(👉\s*)?(https?:\/\/)?\S+\/\S+\s*$/.test(line)).join("\n").trim().slice(0, 1000));
  const [writing, startWriting] = useTransition();
  const link = links.find((l) => l.id === linkId);
  const ad = Math.round(total * (1 - FEE));
  const e = useMemo(() => est(ad), [ad]);

  function write() {
    const fd = new FormData(); fd.set("linkId", linkId); fd.set("offer", offer); fd.set("audience", audience);
    startWriting(async () => { const r = await aiBoostCopy(fd); setHeadline(r.headline); setCaption(r.caption); });
  }

  if (!links.length) return <p className="text-sm text-muted">Create a link first.</p>;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
      <form action={action} className="space-y-6">
        <input type="hidden" name="linkId" value={linkId} /><input type="hidden" name="total" value={total} /><input type="hidden" name="days" value={days} />{poster && <input type="hidden" name="posterId" value={poster.id} />}

        {links.length > 1 && (
          <div><p className="mb-2 text-[13px] font-medium text-ink-2">Which business?</p>
            <div className="flex flex-wrap gap-2">{links.map((l) => <button type="button" key={l.id} onClick={() => setLinkId(l.id)} className={`rounded-full px-4 py-2 text-[14px] ${linkId === l.id ? "bg-ink text-white" : "bg-white shadow-[0_0_0_1px_rgba(0,0,0,.1)]"}`}>{l.title}</button>)}</div>
          </div>
        )}

        <div>
          <p className="mb-2 text-[13px] font-medium text-ink-2">Budget</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {PRESETS.map((v) => (
              <button type="button" key={v} onClick={() => { setTotal(v); setCustom(""); }} className={`h-12 rounded-2xl text-[15px] font-semibold tabular transition ${total === v && !custom ? "bg-ink text-white" : "bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08)] hover:shadow-[0_0_0_1px_rgba(0,0,0,.18)]"}`}>{naira(v)}</button>
            ))}
            <input inputMode="numeric" placeholder="Other ₦" value={custom} onChange={(ev) => { const v = ev.target.value.replace(/\D/g, ""); setCustom(v); if (v) setTotal(Number(v) * 100); }} aria-label="Custom budget in naira" className="h-12 rounded-2xl bg-white px-3 text-center text-[15px] font-semibold tabular shadow-[0_0_0_1px_rgba(0,0,0,.08)] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)]" />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[12.5px] text-muted">
            <span><b className="text-ink tabular">{naira(ad)}</b> goes to the ads</span>
            <span><b className="text-ink tabular">{naira(total - ad)}</b> our setup and management fee</span>
          </div>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-medium text-ink-2">How long?</p>
          <div className="inline-flex rounded-full bg-black/[.05] p-1">{[3, 7, 14].map((d) => <button type="button" key={d} onClick={() => setDays(d)} className={`rounded-full px-5 py-2 text-[14px] ${days === d ? "bg-white font-medium shadow-sm" : "text-muted"}`}>{d} days</button>)}</div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div><label htmlFor="b-c" className="mb-1.5 block text-[13px] font-medium text-ink-2">Show it to people in</label><input id="b-c" name="cities" value={cities} onChange={(ev) => setCities(ev.target.value)} placeholder="Lagos, Abuja" className={inputCls} /></div>
          <div><label htmlFor="b-a" className="mb-1.5 block text-[13px] font-medium text-ink-2">Who buys from you?</label><input id="b-a" name="audience" value={audience} onChange={(ev) => setAudience(ev.target.value)} placeholder="Women 22–40 who love bags" className={inputCls} /></div>
        </div>

        <div className="rounded-[22px] bg-gradient-to-b from-[#f6f4ff] to-white p-4 shadow-[0_0_0_1px_rgba(123,97,255,.14)] sm:p-5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1"><label htmlFor="b-o" className="mb-1.5 block text-[13px] font-medium text-ink-2">What should the ad push?</label><input id="b-o" value={offer} onChange={(ev) => setOffer(ev.target.value)} placeholder="New leather totes, ₦25,000, delivery in 24h" className={inputCls} /></div>
            <button type="button" onClick={write} disabled={writing} className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-b from-[#9c87ff] to-[#6a4dff] px-5 text-[14px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(106,77,255,.8)] disabled:opacity-60">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className={writing ? "animate-spin" : ""}><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z" /></svg>
              {writing ? "Writing…" : "Write my ad"}
            </button>
          </div>
          <div className="mt-4 space-y-3">
            <div><label htmlFor="b-h" className="mb-1.5 block text-[13px] font-medium text-ink-2">Headline</label><input id="b-h" name="headline" maxLength={60} value={headline} onChange={(ev) => setHeadline(ev.target.value)} placeholder="Handmade leather totes in Lagos" className={inputCls} /></div>
            <div><label htmlFor="b-t" className="mb-1.5 block text-[13px] font-medium text-ink-2">Ad text</label><textarea id="b-t" name="caption" rows={4} maxLength={1000} value={caption} onChange={(ev) => setCaption(ev.target.value)} placeholder="Tap “Write my ad”, or type your own." className={`${inputCls} h-auto resize-none py-3`} /></div>
          </div>
        </div>

        {link && !link.trust && <p className="rounded-xl bg-warn-soft px-3 py-2 text-[13px] text-warn">Turn on your trust page first. People from ads check it before they chat.</p>}
        {state?.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
        <button disabled={pending || !link?.trust} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-brand text-[15.5px] font-semibold text-white shadow-[0_12px_30px_-12px_rgba(10,159,92,.8)] disabled:opacity-50">
          {pending ? "One moment…" : `Pay ${naira(total)} and launch`}
        </button>
        <p className="text-center text-[12px] text-faint">We review every ad against Instagram and Facebook rules and launch within 24 hours. If we can&apos;t run it, you get a full refund.</p>
      </form>

      {/* Ad preview + estimate */}
      <div className="space-y-4">
        <div className="overflow-hidden rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.06),0_20px_40px_-24px_rgba(0,0,0,.3)]">
          <div className="flex items-center gap-2.5 px-3.5 py-3">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] text-[13px] font-semibold text-white">{link?.title.charAt(0)}</span>
            <div className="leading-tight"><p className="text-[13px] font-semibold">{link?.title}</p><p className="text-[11px] text-muted">Sponsored</p></div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {poster ? <img src={poster.url} alt="Your poster" className="w-full" /> : link && <img src={link.img} alt="" className="aspect-[1200/630] w-full object-cover" />}
          <div className="flex items-center justify-between bg-[#f5f5f7] px-3.5 py-2.5">
            <p className="line-clamp-1 text-[13px] font-semibold">{headline || "Your headline"}</p>
            <span className="shrink-0 rounded-md bg-[#0a9f5c] px-2.5 py-1.5 text-[11.5px] font-semibold text-white">Send message</span>
          </div>
          <p className="whitespace-pre-wrap px-3.5 py-3 text-[13px] leading-relaxed text-ink-2">{caption || "Your ad text appears here."}</p>
        </div>
        {poster
          ? <p className="flex items-center justify-between gap-3 rounded-2xl bg-[#f1edff] px-4 py-3 text-[12.5px] text-[#5a3fe0]"><span>Your Studio poster is the ad image.</span><button type="button" onClick={() => setPoster(null)} className="font-medium underline">Use my link preview</button></p>
          : <p className="rounded-2xl bg-black/[.03] px-4 py-3 text-[12.5px] text-muted">Want a designed ad? <Link href="/dashboard/studio?tab=poster" className="font-medium text-ink underline">Make a poster</Link> and choose “Use as a Boost ad”.</p>}
        <div className="glass-card rounded-[22px] p-5">
          <p className="text-[13px] font-semibold text-ink">Estimated for {naira(total)} over {days} days</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div><p className="text-[22px] font-semibold tabular tracking-[-0.02em]">{short(e.reach[0])}–{short(e.reach[1])}</p><p className="text-[12px] text-muted">people see it</p></div>
            <div><p className="text-[22px] font-semibold tabular tracking-[-0.02em]">{e.taps[0]}–{e.taps[1]}</p><p className="text-[12px] text-muted">taps to chat</p></div>
          </div>
          <p className="mt-3 text-[11.5px] leading-relaxed text-faint">Estimates from typical Nigerian Instagram and Facebook prices, not a promise. Your real results show up as a “Boost” channel with every chat tagged AD-.</p>
        </div>
      </div>
    </div>
  );
}
