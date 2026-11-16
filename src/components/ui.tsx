import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "signal" | "danger";
const base =
  "relative inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-[-0.01em] transition-[background,box-shadow,transform,color,border-color] duration-200 active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas whitespace-nowrap";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-canvas hover:bg-white shadow-[0_0_0_1px_rgba(255,255,255,.2),0_8px_30px_-8px_rgba(255,255,255,.35)]",
  secondary: "border border-line-strong bg-white/[.04] text-ink hover:bg-white/[.08] hover:border-white/25 backdrop-blur",
  ghost: "text-ink-2 hover:text-ink hover:bg-white/[.06]",
  signal: "bg-signal text-canvas hover:brightness-110 shadow-[0_0_0_1px_rgba(212,242,90,.5),0_10px_40px_-8px_rgba(212,242,90,.55)]",
  danger: "bg-danger text-canvas hover:brightness-110",
};
const sizes = { sm: "h-8 px-3.5 text-[13px]", md: "h-10 px-5 text-sm", lg: "h-12 px-7 text-[15px]" };

export function btn(variant: Variant = "primary", size: keyof typeof sizes = "md", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

export function Button({ variant = "primary", size = "md", className = "", ...p }: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <button {...p} className={btn(variant, size, className)} />;
}

export function LinkButton({ variant = "primary", size = "md", className = "", ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link {...p} className={btn(variant, size, className)} />;
}

export function Card({ className = "", children, id }: { className?: string; children: ReactNode; id?: string }) {
  return <div id={id} className={`panel rounded-[22px] ${className}`}>{children}</div>;
}

export function Label({ children, hint, htmlFor }: { children: ReactNode; hint?: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 flex items-baseline justify-between text-[13px] font-medium text-ink-2">
      <span>{children}</span>
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "h-11 w-full rounded-xl border border-line-strong bg-white/[.03] px-3.5 text-[15px] text-ink placeholder:text-faint outline-none transition focus:border-brand/70 focus:bg-white/[.05] focus:ring-4 focus:ring-brand/15";

export function Input(p: ComponentProps<"input">) {
  return <input {...p} className={`${inputCls} ${p.className ?? ""}`} />;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "brand" | "warn" | "danger" | "signal"; children: ReactNode }) {
  const t = {
    neutral: "bg-white/[.06] text-ink-2 ring-1 ring-inset ring-white/10",
    brand: "bg-brand-soft text-brand ring-1 ring-inset ring-brand/25",
    warn: "bg-warn-soft text-warn ring-1 ring-inset ring-warn/25",
    danger: "bg-danger-soft text-danger ring-1 ring-inset ring-danger/25",
    signal: "bg-signal text-canvas",
  }[tone];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium ${t}`}>{children}</span>;
}

export function Mark({ size = 28 }: { size?: number }) {
  // Gradient via CSS (not SVG defs) so every copy renders even when another copy is display:none.
  return (
    <span aria-hidden className="inline-grid shrink-0 place-items-center bg-gradient-to-br from-signal to-brand" style={{ width: size, height: size, borderRadius: size * 0.28 }}>
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 20 20">
        <path d="M3.5 16.5 L10 3.5 L16.5 16.5" fill="none" stroke="#060908" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="10" cy="12.6" r="2" fill="#060908" />
      </svg>
    </span>
  );
}

export function Logo({ dark: _dark = false }: { dark?: boolean }) {
  void _dark;
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark />
      <span className="font-display text-[17px] font-semibold text-ink">AethronLink</span>
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <code className="rounded-md border border-line bg-white/[.04] px-1.5 py-0.5 font-mono text-[12px] text-ink-2">{children}</code>;
}

/** Small uppercase eyebrow used above section headings. */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`inline-flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[.18em] text-brand ${className}`}>
      <span className="h-px w-6 bg-gradient-to-r from-transparent to-brand" />{children}
    </p>
  );
}
