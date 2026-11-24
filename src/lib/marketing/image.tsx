import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { Layout, PostCopy } from "./writer";

/**
 * The "Signature" design: drawn by our renderer (no image AI), 1080×1350 (4:5, fits Instagram,
 * Facebook, X, LinkedIn, Threads, TikTok photo posts and Status). A deep background, one accent
 * colour, big type. Used for Knotfy's own posts and, with the seller's brand, for sellers' posters.
 */

const W = 1080, H = 1350;
const SOFT = "rgba(255,255,255,.68)";
export const ACCENTS = {
  emerald: { accent: "#00c46a", bg: "#06140c", on: "#06140c" },
  gold: { accent: "#d9b45f", bg: "#14100a", on: "#14100a" },
  rose: { accent: "#ff7a95", bg: "#1a0a10", on: "#1a0a10" },
  royal: { accent: "#6f9bff", bg: "#090f22", on: "#090f22" },
  sunset: { accent: "#ff8f45", bg: "#180c05", on: "#180c05" },
  violet: { accent: "#b48cff", bg: "#110a1f", on: "#110a1f" },
  // Gradients: deep at the top, brighter lower down, always dark enough for white text.
  ocean: { accent: "#ffffff", bg: "#021340", on: "#0a3cb0", gradient: "linear-gradient(170deg, #01102f 0%, #0436a8 55%, #1f6bff 100%)" },
  jade: { accent: "#7dffbf", bg: "#03170d", on: "#03170d", gradient: "linear-gradient(170deg, #020f08 0%, #064d2c 60%, #0a8a4e 100%)" },
  sunrise: { accent: "#ffffff", bg: "#2a0a3d", on: "#b3124f", gradient: "linear-gradient(170deg, #22073a 0%, #8f1157 55%, #ff5a3c 100%)" },
  aurora: { accent: "#ffffff", bg: "#03182a", on: "#075a63", gradient: "linear-gradient(170deg, #021320 0%, #075a63 55%, #12b89a 100%)" },
  plum: { accent: "#ffd36b", bg: "#16052b", on: "#16052b", gradient: "linear-gradient(170deg, #12031f 0%, #3f0f7a 60%, #6c2bd9 100%)" },
} as const;
export type Accent = keyof typeof ACCENTS;
export const isAccent = (v: unknown): v is Accent => typeof v === "string" && v in ACCENTS;

/** Whose post it is. Without one, it's Knotfy's own (logo mark + "knotfy", knotfy.com). */
export type Brand = { name: string; logo: string | null; link: string };
export type SignatureCopy = PostCopy & { price?: string; oldPrice?: string };

const FONT_DIR = path.join(process.cwd(), "src/lib/posters/fonts");
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 600 | 800; style: "normal" }[]> | null = null;
// Latin plus latin-ext (it carries the naira sign ₦).
const loadFonts = () => (fonts ??= Promise.all((["latin", "latin-ext"] as const).flatMap((set) => ([400, 600, 800] as const).map(async (weight) => ({ name: set === "latin" ? "Inter" : "Inter Ext", data: await readFile(path.join(FONT_DIR, `inter-${set}-${weight}-normal.woff`)), weight, style: "normal" as const })))));

type Theme = { accent: string; bg: string; on: string; gradient?: string };

function KnotfyMark({ size, t }: { size: number; t: Theme }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200">
      <circle cx="100" cy="100" r="100" fill={t.accent} />
      <g transform="translate(43 43) scale(0.57)" fill="none">
        <rect x="28" y="28" width="98" height="98" rx="22" stroke={t.on} strokeWidth="26" />
        <rect x="74" y="74" width="98" height="98" rx="22" stroke={t.on} strokeWidth="26" />
        <path d="M104 74H148" stroke={t.accent} strokeWidth="40" /><path d="M100 74H152" stroke={t.on} strokeWidth="26" />
        <path d="M52 126H96" stroke={t.accent} strokeWidth="40" /><path d="M48 126H100" stroke={t.on} strokeWidth="26" />
      </g>
    </svg>
  );
}

function Header({ brand, t }: { brand: Brand | null; t: Theme }) {
  if (!brand) return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "72px 80px 0" }}>
      <KnotfyMark size={64} t={t} />
      <div style={{ display: "flex", fontSize: 50, fontWeight: 800, letterSpacing: -2 }}>knotfy</div>
    </div>
  );
  const initials = brand.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "★";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "72px 80px 0" }}>
      {brand.logo
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={brand.logo} width={72} height={72} style={{ width: 72, height: 72, borderRadius: 72, objectFit: "cover", border: `3px solid ${t.accent}` }} alt="" />
        : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 72, height: 72, borderRadius: 72, background: t.accent, color: t.on, fontSize: 30, fontWeight: 800 }}>{initials}</div>}
      <div style={{ display: "flex", fontSize: brand.name.length > 18 ? 36 : 44, fontWeight: 800, letterSpacing: -1.5 }}>{brand.name}</div>
    </div>
  );
}

const Kicker = ({ text, t }: { text: string; t: Theme }) => text ? <div style={{ display: "flex", fontSize: 30, fontWeight: 600, letterSpacing: 5, color: t.accent, textTransform: "uppercase" }}>{text}</div> : null;
const fit = (s: string, big: number, small: number, at = 34) => (s.length > at ? small : big);

function Footer({ cta, link, t, overlay }: { cta: string; link: string; t: Theme; overlay?: boolean }) {
  const row = (
    <>
      <div style={{ display: "flex", flexShrink: 1, fontSize: link.length > 30 ? 26 : link.length > 22 ? 30 : 34, fontWeight: 600, color: SOFT }}>{link}</div>
      <div style={{ display: "flex", alignItems: "center", height: 84, padding: "0 40px", borderRadius: 84, background: t.accent, color: t.on, fontSize: 32, fontWeight: 800 }}>{cta || "Order now"} →</div>
    </>
  );
  if (!overlay) return <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 28, padding: "0 80px 80px" }}>{row}</div>;
  return <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 330, background: `linear-gradient(180deg, ${t.bg}00 0%, ${t.bg}eb 55%, ${t.bg} 100%)`, display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "0 80px 80px" }}>{row}</div>;
}

const glow = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

function Price({ c, t }: { c: SignatureCopy; t: Theme }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
      <div style={{ display: "flex", fontSize: 88, fontWeight: 800, letterSpacing: -3, color: t.accent }}>{c.price}</div>
      {c.oldPrice ? <div style={{ display: "flex", fontSize: 44, color: SOFT, textDecoration: "line-through" }}>{c.oldPrice}</div> : null}
    </div>
  );
}

function Statement({ c, t }: { c: SignatureCopy; t: Theme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: 34 }}>
      <Kicker text={c.kicker} t={t} />
      <div style={{ display: "flex", fontSize: fit(c.headline, 112, 92), fontWeight: 800, lineHeight: 1.02, letterSpacing: -4.5 }}>{c.headline}</div>
      <div style={{ display: "flex", fontSize: 40, lineHeight: 1.35, color: SOFT, maxWidth: 860 }}>{c.sub}</div>
      {c.price ? <Price c={c} t={t} /> : null}
    </div>
  );
}

function Steps({ c, t }: { c: SignatureCopy; t: Theme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: 30 }}>
      <Kicker text={c.kicker} t={t} />
      <div style={{ display: "flex", fontSize: fit(c.headline, 92, 78), fontWeight: 800, lineHeight: 1.04, letterSpacing: -3.5 }}>{c.headline}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 18 }}>
        {c.points.slice(0, 3).map((p, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 28, padding: "28px 34px", borderRadius: 34, background: "rgba(255,255,255,.06)", border: "2px solid rgba(255,255,255,.08)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 66, height: 66, borderRadius: 66, background: t.accent, color: t.on, fontSize: 34, fontWeight: 800 }}>{i + 1}</div>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 600, flex: 1 }}>{p}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ c, t }: { c: SignatureCopy; t: Theme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: 26 }}>
      <Kicker text={c.kicker} t={t} />
      <div style={{ display: "flex", fontSize: fit(c.stat, 250, 170, 7), fontWeight: 800, lineHeight: 0.95, letterSpacing: -10, color: t.accent }}>{c.stat || "1 tap"}</div>
      <div style={{ display: "flex", fontSize: fit(c.headline, 76, 64), fontWeight: 800, lineHeight: 1.06, letterSpacing: -2.5 }}>{c.headline}</div>
      <div style={{ display: "flex", fontSize: 38, lineHeight: 1.35, color: SOFT, maxWidth: 860 }}>{c.sub}</div>
    </div>
  );
}

function Phone({ c, shot, t }: { c: SignatureCopy; shot: string | null; t: Theme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingTop: 54 }}>
      <Kicker text={c.kicker} t={t} />
      <div style={{ display: "flex", fontSize: fit(c.headline, 78, 66), fontWeight: 800, lineHeight: 1.04, letterSpacing: -3, marginTop: 20 }}>{c.headline}</div>
      <div style={{ display: "flex", justifyContent: "center", flex: 1, marginTop: 44, position: "relative" }}>
        {/* Phone frame; the bottom runs off the image edge, like a product shot */}
        <div style={{ display: "flex", position: "absolute", top: 0, width: 520, height: 1060, borderRadius: 78, background: "#0b0f0d", border: "14px solid #1d2521", boxShadow: "0 40px 120px rgba(0,0,0,.55)", overflow: "hidden" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shot ? <img src={shot} width={492} height={1032} style={{ objectFit: "cover", objectPosition: "top", width: 492, height: 1032 }} alt="" /> : <div style={{ display: "flex", flex: 1, background: "#111" }} />}
          <div style={{ position: "absolute", top: 18, left: 186, width: 120, height: 34, borderRadius: 34, background: "#000" }} />
        </div>
      </div>
    </div>
  );
}

/** A seller's product: the photo in a large rounded card, price tag over its corner, words below. */
function Product({ c, shot, t }: { c: SignatureCopy; shot: string | null; t: Theme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingTop: 44 }}>
      <div style={{ display: "flex", position: "relative", width: 920, height: 640 }}>
        <div style={{ display: "flex", width: 920, height: 640, borderRadius: 48, overflow: "hidden", background: "rgba(255,255,255,.06)", border: "2px solid rgba(255,255,255,.08)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shot ? <img src={shot} width={920} height={640} style={{ width: 920, height: 640, objectFit: "cover" }} alt="" /> : null}
        </div>
        {c.price ? (
          <div style={{ position: "absolute", right: 28, bottom: -38, display: "flex", flexDirection: "column", alignItems: "flex-end", padding: "18px 34px", borderRadius: 32, background: t.accent, color: t.on, boxShadow: "0 20px 50px rgba(0,0,0,.45)" }}>
            {c.oldPrice ? <div style={{ display: "flex", fontSize: 28, fontWeight: 600, textDecoration: "line-through", opacity: 0.7 }}>{c.oldPrice}</div> : null}
            <div style={{ display: "flex", fontSize: 58, fontWeight: 800, letterSpacing: -2 }}>{c.price}</div>
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 64 }}>
        <Kicker text={c.kicker} t={t} />
        <div style={{ display: "flex", fontSize: fit(c.headline, 78, 64, 28), fontWeight: 800, lineHeight: 1.04, letterSpacing: -3 }}>{c.headline}</div>
        <div style={{ display: "flex", fontSize: 34, lineHeight: 1.35, color: SOFT, maxWidth: 900 }}>{c.sub}</div>
      </div>
    </div>
  );
}

export type SignatureLayout = Layout | "product";

export async function renderPost(o: { layout: SignatureLayout; copy: SignatureCopy; screenshot?: string | null; brand?: Brand | null; accent?: Accent; headers?: Record<string, string> }) {
  const t: Theme = ACCENTS[o.accent ?? "emerald"];
  const brand = o.brand ?? null;
  const link = brand?.link ?? "knotfy.com";
  const c = o.copy;
  const body = o.layout === "steps" ? <Steps c={c} t={t} /> : o.layout === "stat" ? <Stat c={c} t={t} /> : o.layout === "phone" ? <Phone c={c} shot={o.screenshot ?? null} t={t} /> : o.layout === "product" ? <Product c={c} shot={o.screenshot ?? null} t={t} /> : <Statement c={c} t={t} />;
  const overlay = o.layout === "phone"; // the phone runs under the bottom bar, so the bar fades over it
  const tree = (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: t.gradient ?? t.bg, color: "#fff", fontFamily: "Inter, Inter Ext", position: "relative", overflow: "hidden" }}>
      {/* Soft accent light, top right and bottom left */}
      <div style={{ position: "absolute", top: -320, right: -260, width: 900, height: 900, borderRadius: 900, background: `radial-gradient(circle, ${glow(t.accent, 0.28)} 0%, ${glow(t.accent, 0)} 65%)` }} />
      <div style={{ position: "absolute", bottom: -380, left: -300, width: 900, height: 900, borderRadius: 900, background: `radial-gradient(circle, ${glow(t.accent, 0.14)} 0%, ${glow(t.accent, 0)} 65%)` }} />
      <Header brand={brand} t={t} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "0 80px", position: "relative" }}>{body}</div>
      {overlay ? <Footer cta={c.cta} link={link} t={t} overlay /> : <Footer cta={c.cta} link={link} t={t} />}
    </div>
  );
  return new ImageResponse(tree, { width: W, height: H, fonts: await loadFonts(), headers: o.headers });
}
