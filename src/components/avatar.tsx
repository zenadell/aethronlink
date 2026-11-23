/**
 * Seller / business avatar: the uploaded logo or photo when there is one, otherwise a monogram in
 * Knotfy's own style, identical for everyone: deep green-black, white initials in tight type and a
 * hairline inner edge. No per-person colours. Works in server and client components (no hooks).
 */
import type { CSSProperties } from "react";

export function initialsOf(name: string) {
  const words = name.replace(/\(.*?\)/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "K";
  return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0]).toUpperCase();
}

/** Monogram colours (also used by the WhatsApp preview image). */
export const MONOGRAM = { bg: "#0f1a14", edge: "rgba(255,255,255,.10)", text: "#ffffff" };

/**
 * `ring`: a slim Knotfy-green band that slowly circles the avatar (like Google's profile ring), with a
 * thin white gap. Used for the signed-in seller and on the public seller page; lists stay static.
 */
export function Avatar(props: { name: string; src?: string | null; size?: number; shape?: "circle" | "squircle"; className?: string; ring?: boolean }) {
  if (!props.ring) return <Face {...props} />;
  const size = props.size ?? 36;
  const band = Math.max(2, Math.round(size / 18)), gap = Math.max(1.5, Math.round(size / 24));
  const inner = size - 2 * (band + gap);
  return (
    <span className={`av-ring ${props.className ?? ""}`} style={{ width: size, height: size, ["--av-ring" as string]: `${band + gap}px`, ["--av-gap" as string]: `${gap}px` } as CSSProperties}>
      <Face {...props} size={inner} shape="circle" className="" />
    </span>
  );
}

function Face({ name, src, size = 36, shape = "circle", className = "" }: { name: string; src?: string | null; size?: number; shape?: "circle" | "squircle"; className?: string }) {
  const radius = shape === "circle" ? "9999px" : `${Math.round(size * 0.28)}px`;
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} className={`shrink-0 object-cover shadow-[0_0_0_1px_rgba(0,0,0,.06)] ${className}`} style={{ width: size, height: size, borderRadius: radius }} />;
  }
  const text = initialsOf(name);
  const style: CSSProperties = {
    width: size, height: size, borderRadius: radius, background: MONOGRAM.bg, color: MONOGRAM.text,
    boxShadow: `inset 0 0 0 1px ${MONOGRAM.edge}`,
    fontSize: Math.round(size * (text.length > 1 ? 0.36 : 0.42)), letterSpacing: "-0.01em", fontWeight: 600,
  };
  return <span aria-hidden className={`inline-grid shrink-0 select-none place-items-center leading-none ${className}`} style={style}>{text}</span>;
}
