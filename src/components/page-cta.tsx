"use client";
import { useEffect, useState } from "react";

/** Share the seller's page: the phone's share sheet, or copy the link where there is none. */
export function ShareButton({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      setCopied(true); setTimeout(() => setCopied(false), 1600);
    } catch { /* closed the share sheet */ }
  };
  return (
    <button type="button" onClick={share} className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--pg-card)] px-3.5 text-[13px] font-semibold text-[var(--pg-ink)] shadow-[0_0_0_1px_var(--pg-line)] transition active:scale-95">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
      {copied ? "Link copied" : "Share"}
    </button>
  );
}

/**
 * The bottom chat button for the banner page: hidden while the header's own button is on screen, then it slides
 * in as a slim floating pill, so the first screen shows one button, not two.
 */
export function StickyCta({ href, label, watch }: { href: string; label: string; watch: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById(watch);
    if (!el) { setShow(true); return; }
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [watch]);
  return (
    <div className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] transition duration-500 ease-[cubic-bezier(.2,.9,.25,1)] ${show ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}>
      <a href={href} tabIndex={show ? 0 : -1} aria-hidden={!show} className={`mx-auto flex h-[52px] max-w-[448px] items-center justify-center gap-2.5 rounded-[var(--pg-radius)] text-[15.5px] font-semibold shadow-[0_18px_40px_-16px_rgba(0,0,0,.55)] transition active:scale-[.98] ${show ? "pointer-events-auto" : ""}`} style={{ background: "var(--pg-ink)", color: "var(--pg-fade)" }}>
        <ChatGlyph />
        {label}
      </a>
    </div>
  );
}

export function ChatGlyph() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>;
}
