import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "signal" | "danger";
const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background,box-shadow,transform,color] duration-150 active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas whitespace-nowrap";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-ink-2 shadow-[0_1px_0_rgba(255,255,255,.12)_inset,0_1px_2px_rgba(0,0,0,.2)]",
  secondary: "bg-surface text-ink border border-line hover:border-line-strong hover:bg-white shadow-[0_1px_2px_rgba(12,19,16,.04)]",
  ghost: "text-ink-2 hover:bg-sunken",
  signal: "bg-signal text-ink hover:brightness-95",
  danger: "bg-danger text-white hover:brightness-110",
};
const sizes = { sm: "h-8 px-3.5 text-[13px]", md: "h-10 px-5 text-sm", lg: "h-12 px-6 text-[15px]" };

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
  return <div id={id} className={`rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(12,19,16,.04)] ${className}`}>{children}</div>;
}

export function Label({ children, hint, htmlFor }: { children: ReactNode; hint?: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-ink-2">
      <span>{children}</span>
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted/70 outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10";

export function Input(p: ComponentProps<"input">) {
  return <input {...p} className={`${inputCls} ${p.className ?? ""}`} />;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "brand" | "warn" | "danger" | "signal"; children: ReactNode }) {
  const t = {
    neutral: "bg-sunken text-ink-2",
    brand: "bg-brand-soft text-brand",
    warn: "bg-warn-soft text-warn",
    danger: "bg-danger-soft text-danger",
    signal: "bg-signal text-ink",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium ${t}`}>{children}</span>;
}

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="9" fill={dark ? "#d4f25a" : "#0b110e"} />
        <path d="M9 22 L16 9 L23 22" fill="none" stroke={dark ? "#0b110e" : "#d4f25a"} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="16" cy="18.5" r="2.2" fill={dark ? "#0b110e" : "#d4f25a"} />
      </svg>
      <span className={`font-display text-[17px] font-semibold ${dark ? "text-white" : "text-ink"}`}>AethronLink</span>
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <code className="rounded-md bg-sunken px-1.5 py-0.5 font-mono text-[12px] text-ink-2">{children}</code>;
}
