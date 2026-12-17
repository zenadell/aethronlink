"use client";
import { LIQUID_COLORS, LiquidCanvas, liquidFrom, type LiquidColor } from "./page-liquid";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { savePageDesign } from "@/app/dashboard/profile/design-actions";
import { BUTTONS, PAGE_FONTS, PAGE_THEMES, SECTIONS, cleanLink, type PageDesign, type PageTheme, type Section } from "@/lib/page-design";
import { StatusSheet } from "./status-sheet";
import { draftUrl, setDraft } from "@/lib/preview-draft";
import { PageUpsell } from "./page-upsell";

const group = "overflow-hidden rounded-[20px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)]";
const chip = (on: boolean) => `rounded-full px-3.5 py-1.5 text-[13px] transition ${on ? "bg-ink font-medium text-white" : "bg-black/[.05] text-ink-2 hover:bg-black/[.08]"}`;
const FONT_SAMPLE: Record<keyof typeof PAGE_FONTS, React.CSSProperties> = {
  modern: { fontWeight: 700 }, elegant: { fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 700 },
  bold: { fontFamily: "Impact, 'Arial Narrow', sans-serif", textTransform: "uppercase", letterSpacing: ".02em" }, classic: { fontFamily: "Georgia, serif" },
};

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-2"><p className="text-[13px] font-medium text-ink">{label}</p>{hint && <span className="text-[11.5px] text-muted">{hint}</span>}</div>
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

/**
 * Page design (Pro and Business): curated themes, light/dark, fonts, buttons, button text, an
 * announcement, cover style and sections. Starter sees it locked with the way to upgrade.
 */
export function PageDesigner({ linkId, initial, tier, previewHref, hideSections = [], liquidGrant = false, coverChoice = true, official = false }: { linkId: string; initial: PageDesign; tier: "none" | "pro" | "business"; previewHref: string; hideSections?: Section[]; liquidGrant?: boolean; coverChoice?: boolean; official?: boolean }) {
  const router = useRouter();
  const [d, setD] = useState(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [busy, start] = useTransition();
  const [sheet, setSheet] = useState<{ state: "working" | "success" | "error"; text?: string; upgrade?: boolean } | null>(null);
  const [compare, setCompare] = useState(false);
  const locked = tier === "none";
  const biz = tier === "business";
  const dirty = JSON.stringify(d) !== saved;
  const liquidOk = !locked || liquidGrant;
  useEffect(() => { setDraft("design", dirty && liquidOk ? d : null); }, [d, dirty, liquidOk]);
  useEffect(() => () => setDraft("design", null), []);
  const set = <K extends keyof PageDesign>(k: K, v: PageDesign[K]) => setD((x) => ({ ...x, [k]: v }));
  const move = (s: Section, by: -1 | 1) => setD((x) => {
    const o = [...x.order]; const i = o.indexOf(s); const j = i + by;
    if (j < 0 || j >= o.length) return x;
    [o[i], o[j]] = [o[j], o[i]];
    return { ...x, order: o };
  });
  const save = () => { setSheet({ state: "working" }); start(async () => {
    const r = await savePageDesign(linkId, d);
    if (!r.ok) { setSheet({ state: "error", text: r.error, upgrade: r.upgrade }); return; }
    setSaved(JSON.stringify(d)); setSheet({ state: "success" }); router.refresh();
  }); };

  return (
    <section className="relative">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-[13px] font-medium text-muted">Page design</h2>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${locked ? "bg-black/[.06] text-ink-2" : "bg-brand-soft text-brand"}`}>{locked ? "🔒 Pro" : biz ? "Business" : "Pro"}</span>
      </div>
      <div className={`${group} divide-y divide-black/[.05] ${locked ? "pointer-events-none select-none opacity-55" : ""}`} aria-disabled={locked}>
        <Row label="Colour theme" hint={PAGE_THEMES[d.theme].name}>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(PAGE_THEMES) as PageTheme[]).map((k) => (
              <button key={k} type="button" onClick={() => set("theme", k)} aria-label={PAGE_THEMES[k].name} title={PAGE_THEMES[k].name}
                className={`h-9 w-9 rounded-full transition ${d.theme === k ? "ring-2 ring-ink ring-offset-2" : "ring-1 ring-black/10 hover:scale-105"}`} style={{ background: PAGE_THEMES[k].btn }} />
            ))}
          </div>
        </Row>
        <Row label="Look">
          <div className="flex flex-wrap gap-1.5">
            {(["light", "dark"] as const).map((m) => <button key={m} type="button" onClick={() => set("mode", m)} className={chip(d.mode === m)}>{m === "light" ? "Light" : "Dark"}</button>)}
          </div>
        </Row>
        <Row label="Font for your name">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(PAGE_FONTS) as (keyof typeof PAGE_FONTS)[]).map((f) => <button key={f} type="button" onClick={() => set("font", f)} className={chip(d.font === f)} style={FONT_SAMPLE[f]}>{PAGE_FONTS[f]}</button>)}
          </div>
        </Row>
        <Row label="Buttons and cards">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(BUTTONS) as (keyof typeof BUTTONS)[]).map((b) => <button key={b} type="button" onClick={() => set("button", b)} className={`${chip(d.button === b)} ${b === "rounded" ? "!rounded-[10px]" : b === "square" ? "!rounded-[4px]" : ""}`}>{BUTTONS[b]}</button>)}
          </div>
        </Row>
        {official && (
          <Row label="Main button goes to" hint="Only on Knotfy's own pages">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => set("ctaTo", "whatsapp")} className={chip(d.ctaTo === "whatsapp")}>My WhatsApp</button>
              <button type="button" onClick={() => set("ctaTo", "join")} className={chip(d.ctaTo === "join")}>Sign-up page</button>
              <button type="button" onClick={() => setD((x) => ({ ...x, ctaTo: "link", ctaLink: x.ctaLink || "knotfy.com" }))} className={chip(d.ctaTo === "link")}>Any page</button>
            </div>
            {d.ctaTo === "link" && (
              <>
                <input value={d.ctaLink} onChange={(e) => set("ctaLink", e.target.value.slice(0, 300))} type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="knotfy.com" aria-label="Main button link" className="mt-2 h-11 w-full rounded-xl bg-[#f6f6f3] px-3.5 text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
                <p className={`mt-1.5 text-[11.5px] ${cleanLink(d.ctaLink) ? "text-muted" : "text-[#b42318]"}`}>{cleanLink(d.ctaLink) ? "Your website, a price page, a post… Taps are counted on your page." : "Type a web address, like knotfy.com. Until then the button opens the sign-up page."}</p>
              </>
            )}
          </Row>
        )}
        <Row label="Main button text" hint={official && d.ctaTo !== "whatsapp" ? "Leave empty for “Join Knotfy”" : "Leave empty for “Chat on WhatsApp”"}>
          <input value={d.cta} onChange={(e) => set("cta", e.target.value.slice(0, 28))} placeholder="Order on WhatsApp" className="h-11 w-full rounded-xl bg-[#f6f6f3] px-3.5 text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
        </Row>
        <Row label="Announcement" hint="A sale, new stock, holiday hours…">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => set("announceStyle", "bar")} className={chip(d.announceStyle === "bar")}>Bar on the page</button>
              <button type="button" onClick={() => set("announceStyle", "popup")} className={chip(d.announceStyle === "popup")}>Pop-up when buyers arrive</button>
            </div>
            <input value={d.announceTitle} onChange={(e) => set("announceTitle", e.target.value.slice(0, 40))} placeholder="Title (optional), e.g. Christmas sale" aria-label="Announcement title" className="h-11 w-full rounded-xl bg-[#f6f6f3] px-3.5 text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
            <textarea value={d.announcement} onChange={(e) => set("announcement", e.target.value.slice(0, 160))} rows={2} placeholder="20% off every bag until Friday. Free delivery in Lagos." aria-label="Announcement message" className="w-full resize-none rounded-xl bg-[#f6f6f3] px-3.5 py-3 text-[16px] leading-snug outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
            <div className="grid gap-2 sm:grid-cols-2">
              <input value={d.announceCta} onChange={(e) => set("announceCta", e.target.value.slice(0, 28))} placeholder={d.announceLink ? "Button text, e.g. Shop now" : "Button text, e.g. Order now"} aria-label="Announcement button text" className="h-11 w-full rounded-xl bg-[#f6f6f3] px-3.5 text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
              <input value={d.announceLink} onChange={(e) => set("announceLink", e.target.value.slice(0, 300))} type="url" inputMode="url" placeholder="Link (optional), e.g. yourstore.com" aria-label="Announcement button link" className="h-11 w-full rounded-xl bg-[#f6f6f3] px-3.5 text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
            </div>
            <p className="text-[11.5px] text-muted">{d.announceStyle === "popup" ? "Greets each buyer once when they open your page. It also stays on the page as a bar." : "A neat bar under your header; buyers tap it to read the full message."} The button opens your WhatsApp, or your website or store if you add a link. Leave the message empty to hide it.</p>
          </div>
        </Row>
        <Row label={coverChoice ? "Top of the page" : "Your numbers"}>
          <div className="flex flex-wrap gap-1.5">
            {/* With the banner, the picture at the top has one home: the card at the top of Profile. */}
            {coverChoice && <button type="button" onClick={() => set("cover", "photo")} className={chip(d.cover === "photo")}>Cover photo</button>}
            {coverChoice && <button type="button" onClick={() => set("cover", "plain")} className={chip(d.cover === "plain")}>Logo only</button>}
            <button type="button" onClick={() => set("stats", !d.stats)} className={chip(d.stats)}>{d.stats ? "✓ " : ""}Show numbers</button>
          </div>
        </Row>
        <Row label="Sections" hint="Order and show or hide">
          <ul className="space-y-1.5">
            {d.order.map((s, i) => {
              if (hideSections.includes(s)) return null; // a section whose feature isn't switched on yet
              const off = d.hidden.includes(s);
              return (
                <li key={s} className="flex items-center gap-2 rounded-xl bg-[#f6f6f3] px-3 py-2">
                  <span className={`flex-1 text-[13.5px] ${off ? "text-muted line-through" : "text-ink"}`}>{SECTIONS[s]}</span>
                  <button type="button" onClick={() => move(s, -1)} disabled={i === 0} aria-label={`Move ${SECTIONS[s]} up`} className="grid h-8 w-8 place-items-center rounded-full text-ink-2 hover:bg-black/[.06] disabled:opacity-30">↑</button>
                  <button type="button" onClick={() => move(s, 1)} disabled={i === d.order.length - 1} aria-label={`Move ${SECTIONS[s]} down`} className="grid h-8 w-8 place-items-center rounded-full text-ink-2 hover:bg-black/[.06] disabled:opacity-30">↓</button>
                  <button type="button" onClick={() => set("hidden", off ? d.hidden.filter((x) => x !== s) : [...d.hidden, s])} className="rounded-full bg-white px-2.5 py-1 text-[12px] font-medium text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.08)]">{off ? "Show" : "Hide"}</button>
                </li>
              );
            })}
          </ul>
        </Row>
        <Row label="Business extras" hint={biz ? "" : "Business plan"}>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => (biz ? set("hideBranding", !d.hideBranding) : setCompare(true))} className={`${chip(biz && d.hideBranding)} ${biz ? "" : "opacity-50"}`}>{biz && d.hideBranding ? "✓ " : ""}Remove Knotfy branding</button>
            <button type="button" onClick={() => (biz ? set("gradientBg", !d.gradientBg) : setCompare(true))} className={`${chip(biz && d.gradientBg)} ${biz ? "" : "opacity-50"}`}>{biz && d.gradientBg ? "✓ " : ""}Gradient background</button>
          </div>
          {!biz && !locked && <p className="mt-2 text-[12px] text-muted"><button type="button" onClick={() => setCompare(true)} className="font-medium text-brand">See it on your page</button> · <Link href="/dashboard/billing" className="font-medium text-ink-2">Upgrade to Business</Link> to remove the Knotfy branding and use a gradient background.</p>}
        </Row>
      </div>


      {liquidOk && (
        <div className={`${group} mt-3`}>
          <Row label="Liquid light" hint={locked ? "Given to you by Knotfy" : "Soft moving light behind your page"}>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => set("liquidOn", false)} className={chip(!d.liquidOn)}>Off</button>
                <button type="button" onClick={() => set("liquidOn", true)} className={chip(d.liquidOn)}>On</button>
              </div>
              {d.liquidOn && (
                <>
                  {/* Live preview: every change shows here straight away. */}
                  <div className={`relative h-40 overflow-hidden rounded-[20px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.06)] ${d.mode === "dark" ? "bg-[#0c100e]" : "bg-[#fbfbf9]"}`}>
                    <LiquidCanvas s={liquidFrom(d)} className="absolute inset-0" />
                    <div className={`absolute inset-x-6 bottom-5 rounded-[16px] px-4 py-3 backdrop-blur-sm ${d.mode === "dark" ? "bg-white/10 text-white" : "bg-white/70 text-ink"}`}>
                      <p className="text-[13.5px] font-semibold">Your page</p>
                      <p className={`text-[12px] ${d.mode === "dark" ? "text-white/60" : "text-muted"}`}>This is how the light moves behind it</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(LIQUID_COLORS) as LiquidColor[]).map((k) => (
                      <button key={k} type="button" onClick={() => set("liquidColor", k)} aria-label={LIQUID_COLORS[k].name} aria-pressed={d.liquidColor === k} title={LIQUID_COLORS[k].name}
                        className={`h-9 w-9 rounded-full transition ${d.liquidColor === k ? "ring-2 ring-ink ring-offset-2" : ""}`} style={{ background: `conic-gradient(from 200deg, ${LIQUID_COLORS[k].c.join(", ")}, ${LIQUID_COLORS[k].c[0]})` }} />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {([["drift", "Drift"], ["rise", "Rise"], ["swirl", "Swirl"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => set("liquidFlow", k)} className={chip(d.liquidFlow === k)}>{l}</button>)}
                  </div>
                  {([["liquidSpeed", "Speed", 0.4, 2.5, 0.1, "Slow", "Fast"], ["liquidStrength", "How noticeable", 0.1, 1, 0.05, "Subtle", "Bold"], ["liquidSoft", "How liquid", 20, 120, 5, "Calm", "Swirly"]] as const).map(([k, l, lo, hi, st, a, b]) => (
                    <label key={k} className="block">
                      <span className="flex justify-between text-[12.5px] text-muted"><span className="font-medium text-ink-2">{l}</span><span>{a} · {b}</span></span>
                      <input type="range" min={lo} max={hi} step={st} value={d[k]} onChange={(e) => set(k, Number(e.target.value))} className="mt-1 w-full accent-[var(--brand)]" />
                    </label>
                  ))}
                </>
              )}
            </div>
          </Row>
        </div>
      )}
      {locked ? (
        <div className="absolute inset-x-3 top-14 rounded-[22px] bg-white/95 p-5 text-center shadow-[0_20px_50px_-20px_rgba(0,0,0,.35)] backdrop-blur">
          <p className="text-[16px] font-semibold tracking-[-0.01em]">Make your page your own</p>
          <p className="mx-auto mt-1 max-w-[320px] text-[13.5px] text-muted">11 colour themes in light or dark, your own fonts and buttons, an announcement bar and your sections in your order. With Pro.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => setCompare(true)} className="inline-flex h-11 items-center rounded-full bg-black/[.05] px-5 text-[14px] font-medium text-ink">See it on your page</button>
            <Link href="/dashboard/billing" className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-[14px] font-semibold text-white">Upgrade to Pro</Link>
          </div>
        </div>
      ) : null}
      {(!locked || liquidGrant) && (
        <div className={dirty || busy ? "sticky bottom-[76px] z-10 mt-3 lg:bottom-4" : "mt-3"}>
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={busy || !dirty} className="h-12 flex-1 rounded-full bg-ink text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(0,0,0,.6)] transition hover:bg-black disabled:bg-transparent disabled:text-muted disabled:shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">{busy ? "Publishing…" : dirty ? "Publish design" : "Design published"}</button>
            <a href={dirty && liquidOk ? draftUrl(previewHref, { design: d }) : previewHref} target="_blank" className="grid h-12 place-items-center rounded-full bg-white px-5 text-[14px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.1)]">Preview ↗</a>
          </div>
        </div>
      )}
      <PageUpsell open={compare} onClose={() => setCompare(false)} target={locked ? "pro" : "business"} mine={d} previewHref={previewHref} current={locked ? "Starter" : "Pro"} />
      <StatusSheet open={!!sheet} state={sheet?.state ?? "working"} onClose={() => {
        const offer = sheet?.state === "success" && !biz && !locked && (() => { try { if (localStorage.getItem("kn-page-biz")) return false; localStorage.setItem("kn-page-biz", "1"); } catch { /* show it */ } return true; })();
        setSheet(null);
        if (offer) setTimeout(() => setCompare(true), 450);
      }}
        title={sheet?.state === "working" ? "Publishing your page…" : sheet?.state === "error" ? "There is a problem" : "We are live! 🎉"}
        body={sheet?.state === "working" ? "Performing a little internet magic." : sheet?.state === "error" ? sheet.text : "Your new design is live. Buyers see it now."}
        actions={sheet?.state === "error" ? (sheet.upgrade ? [{ label: "Close" }, { label: "Upgrade", href: "/dashboard/billing", primary: true }] : [{ label: "Close", primary: true }]) : [{ label: "Close" }, { label: "View live", href: previewHref, external: true, primary: true }]} />
    </section>
  );
}
