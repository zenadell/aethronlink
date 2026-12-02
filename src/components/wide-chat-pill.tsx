"use client";
import { useEffect, useState } from "react";

/** Laptop seller pages: once the hero (with its chat button) scrolls away, one floating chat button appears. */
export function WideChatPill({ href, label, style }: { href: string; label: string; style: React.CSSProperties }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 520);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <a href={href} aria-hidden={!show} tabIndex={show ? 0 : -1}
      className={`fixed bottom-7 right-7 z-30 hidden h-14 items-center gap-2.5 rounded-full px-6 text-[15.5px] font-semibold transition-all duration-500 ease-[cubic-bezier(.16,1,.3,1)] hover:brightness-105 lg:flex ${show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}
      style={style}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
      {label}
    </a>
  );
}
