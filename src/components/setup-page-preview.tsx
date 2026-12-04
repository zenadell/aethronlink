"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Avatar } from "./avatar";
import { Logo } from "./ui";
import { DEFAULT_DESIGN, designVars } from "@/lib/page-design";
import { fmtMoney } from "@/lib/money";

/**
 * The seller's page as buyers will see it, drawn from the first-page setup's answers while they type,
 * before anything is saved. Same look as the public page (default theme), in the same phone frame as
 * the Profile preview. Empty answers show soft placeholders; the part the current step fills is
 * scrolled into view.
 */
export type SetupPreviewData = {
  title: string;
  kind: string;
  city: string;
  about: string;
  bio: string;
  writing?: boolean;
  logo: string | null;
  cover: string | null;
  phone: string | null;
  products: { key: string; thumb: string; name: string; price: string }[];
  currency: string;
  focus: "name" | "phone" | "about" | "images" | "products" | "saving";
};

const card = "rounded-[var(--pg-card-radius)] bg-[var(--pg-card)] shadow-[0_0_0_1px_var(--pg-line)]";
const ghost = "rounded-full bg-black/[.06]";

export function SetupPagePreview(p: SetupPreviewData) {
  const scroller = useRef<HTMLDivElement>(null);
  const products = useRef<HTMLElement>(null);
  const name = p.title.trim() || "Your business";
  const line = [p.kind, p.city.trim()].filter(Boolean).join(" · ");
  const desc = p.bio.trim();
  const price = (v: string) => { const n = Number(v.replace(/[^\d.]/g, "")); return v.trim() && Number.isFinite(n) && n > 0 ? fmtMoney(Math.round(n * 100), p.currency) : null; };

  // Products sit below the header: bring them into view on that step, and go back to the top otherwise.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const top = p.focus === "products" && products.current ? products.current.offsetTop - 16 : 0;
    el.scrollTo({ top, behavior: "smooth" });
  }, [p.focus]);

  return (
    <div className="mx-auto w-[300px]">
      <div className="rounded-[44px] bg-[#0f1411] p-[10px] shadow-[0_30px_60px_-30px_rgba(0,0,0,.5)]">
        <div className="relative h-[600px] overflow-hidden rounded-[34px]" style={{ ...designVars(DEFAULT_DESIGN), background: "var(--pg-bg)" } as React.CSSProperties}>
          {/* Drawn at a real phone's width, then scaled into the frame, like the Profile preview. */}
          <div className="absolute left-0 top-0 h-[769px] w-[361px] origin-top-left scale-[0.78]">
            <div ref={scroller} className="relative h-full overflow-y-auto overscroll-contain pb-44 [scrollbar-width:none]">
              <div className="px-3 pt-3">
                <div className="flex h-12 items-center justify-between rounded-full bg-white/80 pl-3.5 pr-1.5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
                  <Logo size={22} />
                  <span className="flex h-9 items-center rounded-full bg-[#06140c] px-4 text-[13px] font-semibold text-white">Join Knotfy</span>
                </div>
              </div>
              <div className="px-4 pt-3">
                <section className={`overflow-hidden ${card} shadow-[0_0_0_1px_var(--pg-line),0_20px_50px_-30px_rgba(17,24,20,.35)] ${p.focus === "images" ? "ring-2 ring-[#00c46a]/70" : ""}`}>
                  <div className="relative grid h-40 place-items-center overflow-hidden bg-[var(--pg-soft)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.cover ? <img src={p.cover} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <span className="text-[13px] font-medium text-[var(--pg-muted)]">Your cover photo</span>}
                    {p.cover && <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/25 to-transparent" />}
                  </div>
                  <div className="px-5 pb-6 text-center">
                    <div className="relative z-10 mx-auto -mt-11 grid h-[92px] w-[92px] place-items-center rounded-full bg-[var(--pg-card)] shadow-[0_10px_24px_-10px_rgba(0,0,0,.45)]">
                      <Avatar name={name} src={p.logo} size={86} ring />
                    </div>
                    <h1 className={`mt-3 break-words text-[25px] font-semibold leading-tight tracking-[-0.03em] ${p.title.trim() ? "text-[var(--pg-ink)]" : "text-[var(--pg-muted)]"}`}>{name}</h1>
                    {line
                      ? <p className="mt-1 text-[13.5px] text-[var(--pg-muted)]">{line}</p>
                      : <p className="mt-1 text-[13.5px] text-[var(--pg-muted)] opacity-60">What you sell · Where you are</p>}
                    {desc ? <p className="mx-auto mt-3 max-w-[360px] whitespace-pre-line text-[15px] leading-relaxed text-[var(--pg-ink-2)]">{desc}</p>
                      : p.writing ? <p className="mx-auto mt-3 animate-pulse text-[15px] text-[var(--pg-muted)]">Writing your description…</p>
                      : p.about.trim() ? <p className="mx-auto mt-3 max-w-[360px] whitespace-pre-line text-[15px] italic leading-relaxed text-[var(--pg-muted)]">{p.about.trim()}</p>
                      : <div className="mx-auto mt-4 w-[78%] space-y-2"><span className={`block h-2.5 ${ghost}`} /><span className={`mx-auto block h-2.5 w-4/5 ${ghost}`} /></div>}
                  </div>
                </section>

                <section ref={products} className="mt-5">
                  <h2 className="px-1 text-[13px] font-medium text-[var(--pg-muted)]">From {name}</h2>
                  <div className="-mx-4 mt-2 flex gap-2.5 overflow-hidden px-4 pb-1">
                    {(p.products.length ? p.products : [null, null]).map((s, i) => (
                      <div key={s?.key ?? i} className="w-[62%] shrink-0">
                        <div className={`grid aspect-[4/5] place-items-center overflow-hidden rounded-[var(--pg-card-radius)] ${s ? "bg-black/[.04]" : "bg-[var(--pg-card)] shadow-[inset_0_0_0_1.5px_var(--pg-line)]"}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {s ? <img src={s.thumb} alt="" className="h-full w-full object-cover" /> : <span className="text-[13px] font-medium text-[var(--pg-muted)]">Your product</span>}
                        </div>
                        {s && (s.name || price(s.price)) && (
                          <div className="px-1 pt-2">
                            {s.name && <p className="truncate text-[13.5px] font-medium text-[var(--pg-ink)]">{s.name}</p>}
                            {price(s.price) && <p className="text-[13px] text-[var(--pg-muted)]">{price(s.price)}</p>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
            <div className="absolute inset-x-0 bottom-0 px-4 pb-4 pt-6" style={{ background: "linear-gradient(to top, var(--pg-fade) 0%, color-mix(in srgb, var(--pg-fade) 95%, transparent) 55%, transparent 100%)" }}>
              <div className={`flex h-[54px] items-center justify-center gap-2.5 rounded-[var(--pg-radius)] text-[16px] font-semibold ${p.focus === "phone" ? "ring-2 ring-[#06140c]/25 ring-offset-2" : ""}`} style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)", boxShadow: "var(--pg-btn-shadow)" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
                Chat on WhatsApp
              </div>
              <p className="mt-2 text-center text-[12px] text-[var(--pg-muted)]">{p.phone ? `Chats come to ${p.phone}` : "Chats come to your WhatsApp"}</p>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[12px] text-black/45">What buyers will see · not published yet</p>
    </div>
  );
}

/** Phones and small laptops: a small "See your page" button that opens the preview over the setup. */
export function SetupPreviewToggle(p: SetupPreviewData) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-[12.5px] font-semibold text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08)] active:scale-[.97]">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
        See your page
      </button>
      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label="Your page preview" className="fixed inset-0 z-[100] overflow-y-auto bg-[#f6f6f4]/95 px-4 pb-8 pt-4 backdrop-blur-md" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="mx-auto flex max-w-[300px] items-center justify-between pb-4">
            <p className="text-[15px] font-semibold">Your page so far</p>
            <button type="button" autoFocus onClick={() => setOpen(false)} className="h-9 rounded-full bg-[#111] px-4 text-[13.5px] font-semibold text-white">Back to setup</button>
          </div>
          <SetupPagePreview {...p} />
        </div>,
        document.body,
      )}
    </>
  );
}
