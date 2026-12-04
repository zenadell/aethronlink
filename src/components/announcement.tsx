"use client";
import { useEffect, useState } from "react";

const Megaphone = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12" /></svg>
);

/**
 * The seller's announcement on their profile. "bar": a quiet line under the header that opens the full
 * message. "popup": the message greets buyers once when they arrive (once per announcement, per buyer),
 * and the bar stays so they can open it again. In the dashboard preview it always shows.
 */
export function Announcement({ text, title, style, seller, logo, cta, chatHref, external, preview }: { text: string; title: string; style: "bar" | "popup"; seller: string; logo: string | null; cta: string; chatHref: string; external?: boolean; preview: boolean }) {
  const [open, setOpen] = useState(false);
  const key = `kn-ann:${seller}:${title}:${text}`.slice(0, 200);
  useEffect(() => {
    if (style !== "popup") return;
    let seen = false;
    if (!preview) { try { seen = !!localStorage.getItem(key); localStorage.setItem(key, "1"); } catch { /* show it */ } }
    if (seen) return;
    const t = setTimeout(() => setOpen(true), preview ? 250 : 1100);
    return () => clearTimeout(t);
  }, [style, key, preview]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mb-3 flex w-full items-center gap-3 rounded-[18px] bg-[var(--pg-card)] px-3.5 py-2.5 text-left shadow-[0_0_0_1px_var(--pg-line)] transition active:scale-[.99]">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)" }}><Megaphone size={15} /></span>
        <span className="min-w-0 flex-1">
          {title && <span className="block truncate text-[13px] font-semibold text-[var(--pg-ink)]">{title}</span>}
          <span className={`block truncate text-[13px] ${title ? "text-[var(--pg-muted)]" : "font-medium text-[var(--pg-ink)]"}`}>{text}</span>
        </span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[var(--pg-muted)]" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
      </button>

      <div className={`fixed inset-0 z-50 flex items-end justify-center p-3 transition sm:items-center ${open ? "visible" : "invisible"}`} role="dialog" aria-modal="true" aria-label={title || "Announcement"}>
        <button type="button" aria-label="Close" onClick={() => setOpen(false)} className={`absolute inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
        <div className={`relative w-full max-w-[380px] overflow-hidden rounded-[30px] bg-[var(--pg-card-solid,#fff)] text-center shadow-[0_30px_80px_-20px_rgba(0,0,0,.55)] transition duration-[420ms] ease-[cubic-bezier(.2,.9,.25,1)] ${open ? "translate-y-0 scale-100 opacity-100" : "translate-y-8 scale-95 opacity-0"}`} style={{ background: "var(--pg-popup)" }}>
          <div className="relative px-6 pb-6 pt-7" style={{ background: "linear-gradient(180deg, var(--pg-soft) 0%, transparent 70%)" }}>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full bg-black/[.06] text-[var(--pg-ink-2)]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
            <div className="mx-auto grid h-[60px] w-[60px] place-items-center overflow-hidden rounded-full shadow-[0_8px_20px_-8px_rgba(0,0,0,.4)]" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)" }}>
              {logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt="" className="h-full w-full object-cover" /> : <Megaphone size={24} />}
            </div>
            <p className="mt-3 text-[11.5px] font-semibold uppercase tracking-[.14em] text-[var(--pg-accent-ink)]">{seller}</p>
            <h2 className="mt-1.5 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[var(--pg-ink)]">{title || "Announcement"}</h2>
            <p className="mx-auto mt-2 max-w-[300px] whitespace-pre-line text-[15px] leading-relaxed text-[var(--pg-ink-2)]">{text}</p>
            <a href={chatHref} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})} className="mt-5 flex h-12 w-full items-center justify-center rounded-[var(--pg-radius)] text-[15px] font-semibold shadow-[var(--pg-btn-shadow)] transition active:scale-[.98]" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)" }}>{cta}</a>
            <button type="button" onClick={() => setOpen(false)} className="mt-2 h-10 w-full text-[13.5px] font-medium text-[var(--pg-muted)]">Maybe later</button>
          </div>
        </div>
      </div>
    </>
  );
}
