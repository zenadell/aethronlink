"use client";
import { useEffect, useState } from "react";

/**
 * The seller page's action row: the main WhatsApp button, then three quiet round buttons. Save contact puts
 * the seller in the buyer's phone in one tap; Share sends the page on; QR is for shop counters and flyers.
 */
export function PageActions({ chatHref, cta, vcardHref, shareUrl, title }: { chatHref: string; cta: string; vcardHref: string; shareUrl: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    if (!qrOpen || qr) return;
    import("qrcode").then((Q) => Q.toDataURL(shareUrl, { margin: 1, width: 520, color: { dark: "#0b1a12", light: "#ffffff" } })).then(setQr).catch(() => null);
  }, [qrOpen, qr, shareUrl]);
  useEffect(() => {
    if (!qrOpen) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setQrOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [qrOpen]);

  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title, url: shareUrl }); return; }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true); setTimeout(() => setCopied(false), 1600);
    } catch { /* closed the share sheet */ }
  };
  const round = "flex flex-col items-center gap-1.5 text-[11.5px] font-medium text-[var(--pg-ink-2)] transition active:scale-95";
  const disc = "grid h-12 w-12 place-items-center rounded-full bg-[var(--pg-card)] text-[var(--pg-ink)] shadow-[0_0_0_1px_var(--pg-line),0_6px_16px_-10px_rgba(0,0,0,.35)]";

  return (
    <>
      <a href={chatHref} className="mt-6 flex h-[54px] w-full items-center justify-center gap-2.5 rounded-[var(--pg-radius)] text-[16px] font-semibold transition hover:brightness-105 active:scale-[.98]" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)", boxShadow: "var(--pg-btn-shadow)" }}>
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
        {cta}
      </a>
      <div className="mt-5 flex justify-center gap-7">
        <a href={vcardHref} className={round}>
          <span className={disc}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="10" cy="8" r="3.5" /><path d="M3.5 19.5a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" /></svg></span>
          Save contact
        </a>
        <button type="button" onClick={share} className={round}>
          <span className={disc}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg></span>
          {copied ? "Copied" : "Share"}
        </button>
        <button type="button" onClick={() => setQrOpen(true)} className={round}>
          <span className={disc}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3.5" y="3.5" width="6" height="6" rx="1.2" /><rect x="14.5" y="3.5" width="6" height="6" rx="1.2" /><rect x="3.5" y="14.5" width="6" height="6" rx="1.2" /><path d="M14.5 14.5h2.5v2.5M20.5 14.5v.01M14.5 20.5h6v-3" /></svg></span>
          QR code
        </button>
      </div>

      <div className={`fixed inset-0 z-50 flex items-end justify-center p-3 transition sm:items-center ${qrOpen ? "visible" : "invisible"}`} role="dialog" aria-modal="true" aria-label={`QR code for ${title}`}>
        <button type="button" aria-label="Close" onClick={() => setQrOpen(false)} className={`absolute inset-0 bg-black/55 backdrop-blur-[3px] transition-opacity duration-300 ${qrOpen ? "opacity-100" : "opacity-0"}`} />
        <div className={`relative w-full max-w-[360px] rounded-[30px] p-6 text-center shadow-[0_30px_80px_-20px_rgba(0,0,0,.6)] transition duration-[420ms] ease-[cubic-bezier(.2,.9,.25,1)] ${qrOpen ? "translate-y-0 scale-100 opacity-100" : "translate-y-8 scale-95 opacity-0"}`} style={{ background: "var(--pg-popup)" }}>
          <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[var(--pg-accent-ink)]">Scan to chat</p>
          <h2 className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-[var(--pg-ink)]">{title}</h2>
          <div className="mx-auto mt-5 grid aspect-square w-[230px] place-items-center rounded-[22px] bg-white p-3 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
            {qr ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={qr} alt={`QR code for ${shareUrl}`} className="h-full w-full" /> : <span className="text-[13px] text-[#6b7280]">Making it…</span>}
          </div>
          <p className="mt-3 truncate text-[13px] text-[var(--pg-muted)]">{shareUrl.replace(/^https?:\/\//, "")}</p>
          <div className="mt-5 flex gap-2">
            {qr && <a href={qr} download={`${title.replace(/[^\w]+/g, "-")}-qr.png`} className="flex h-11 flex-1 items-center justify-center rounded-full bg-black/[.06] text-[14px] font-semibold text-[var(--pg-ink)]">Download</a>}
            <button type="button" onClick={() => setQrOpen(false)} className="h-11 flex-1 rounded-full text-[14px] font-semibold" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)" }}>Done</button>
          </div>
        </div>
      </div>
    </>
  );
}
