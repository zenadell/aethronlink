"use client";
import { useEffect, useState } from "react";

/** Shows its children (the sticky WhatsApp button) only once the visitor has scrolled past the page's own button. */
export function RevealOnScroll({ after = 460, className = "", style, children }: { after?: number; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = () => setOn(window.scrollY > after);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, [after]);
  return (
    <div className={`${className} transition-all duration-300 ease-[cubic-bezier(.2,.9,.25,1)] ${on ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`} style={style} aria-hidden={!on}>
      {children}
    </div>
  );
}
