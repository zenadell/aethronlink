import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "signal" | "danger";
const base =
  "relative inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-[-0.01em] transition-[background,box-shadow,transform,color] duration-200 active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25 whitespace-nowrap";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-black shadow-[0_1px_2px_rgba(0,0,0,.12),inset_0_1px_0_rgba(255,255,255,.12)]",
  secondary: "bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08),0_1px_2px_rgba(0,0,0,.05)] hover:shadow-[0_0_0_1px_rgba(0,0,0,.14),0_2px_6px_rgba(0,0,0,.08)]",
  ghost: "text-ink-2 hover:bg-black/[.05]",
  signal: "bg-brand text-white hover:bg-brand-ink shadow-[0_1px_2px_rgba(10,159,92,.3),0_8px_24px_-8px_rgba(10,159,92,.55),inset_0_1px_0_rgba(255,255,255,.2)]",
  danger: "bg-danger text-white hover:brightness-110",
};
const sizes = { sm: "h-8 px-3.5 text-[13px]", md: "h-10 px-5 text-[14px]", lg: "h-12 px-7 text-[15px]" };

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
  return <div id={id} className={`glass-card rounded-[26px] ${className}`}>{children}</div>;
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
  "h-12 w-full rounded-[14px] border-0 bg-white px-4 text-[15px] text-ink shadow-[0_0_0_1px_rgba(0,0,0,.1),0_1px_2px_rgba(0,0,0,.04)] placeholder:text-faint outline-none transition focus:shadow-[0_0_0_1.5px_var(--brand),0_0_0_5px_rgba(10,159,92,.14)]";

export function Input(p: ComponentProps<"input">) {
  return <input {...p} className={`${inputCls} ${p.className ?? ""}`} />;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "brand" | "warn" | "danger" | "signal"; children: ReactNode }) {
  const t = {
    neutral: "bg-black/[.05] text-ink-2",
    brand: "bg-brand-soft text-brand-ink",
    warn: "bg-warn-soft text-warn",
    danger: "bg-danger-soft text-danger",
    signal: "bg-brand text-white",
  }[tone];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-medium ${t}`}>{children}</span>;
}

/**
 * Knotfy mark: two square links, woven (one passes over at the top, under at the bottom),
 * drawn on a 200-unit grid. `bg` is the colour behind the glyph; it cuts the over/under gaps.
 */
export const BRAND = { green: "#00c46a", ink: "#06140c" } as const;
export function MarkGlyph({ ink, bg }: { ink: string; bg: string }) {
  return (
    <g fill="none">
      <rect x="28" y="28" width="98" height="98" rx="22" stroke={ink} strokeWidth="26" />
      <rect x="74" y="74" width="98" height="98" rx="22" stroke={ink} strokeWidth="26" />
      <path d="M104 74H148" stroke={bg} strokeWidth="40" />
      <path d="M100 74H152" stroke={ink} strokeWidth="26" />
      <path d="M52 126H96" stroke={bg} strokeWidth="40" />
      <path d="M48 126H100" stroke={ink} strokeWidth="26" />
    </g>
  );
}

/** The mark: a solid green circle with the dark links inside. `ink` / `white` tones for other backgrounds. */
export function Mark({ size = 28, tone = "green" }: { size?: number; tone?: "green" | "ink" | "white" }) {
  const disc = tone === "green" ? BRAND.green : tone === "ink" ? BRAND.ink : "#ffffff";
  const glyph = tone === "ink" ? BRAND.green : BRAND.ink;
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 200 200" className="shrink-0">
      <circle cx="100" cy="100" r="100" fill={disc} />
      <g transform="translate(43 43) scale(0.57)"><MarkGlyph ink={glyph} bg={disc} /></g>
    </svg>
  );
}

export function Logo({ dark = false, size = 28 }: { dark?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Mark size={size} />
      <span className={`font-bold tracking-[-0.045em] ${dark ? "text-white" : "text-[#06140c]"}`} style={{ fontSize: size * 0.82, lineHeight: 1 }}>knotfy</span>
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <code className="rounded-md bg-black/[.05] px-1.5 py-0.5 font-mono text-[12px] text-ink-2">{children}</code>;
}

/** Apple-style kicker: a short coloured line above a headline. */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-[19px] font-semibold tracking-[-0.02em] text-brand sm:text-[21px] ${className}`}>{children}</p>;
}
