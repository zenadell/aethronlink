import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { Layout, PostCopy } from "./writer";

/**
 * Knotfy's own post images: drawn by our renderer (no image AI), 1080×1350 (4:5, fits Instagram,
 * Facebook, X, LinkedIn, Threads and TikTok photo posts). Dark Knotfy green, one accent, big type.
 */

const W = 1080, H = 1350;
const INK = "#06140c", GREEN = "#00c46a", SOFT = "rgba(255,255,255,.68)";
const FONT_DIR = path.join(process.cwd(), "src/lib/posters/fonts");
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 600 | 800; style: "normal" }[]> | null = null;
// Latin plus latin-ext (it carries the naira sign ₦).
const loadFonts = () => (fonts ??= Promise.all((["latin", "latin-ext"] as const).flatMap((set) => ([400, 600, 800] as const).map(async (weight) => ({ name: set === "latin" ? "Inter" : "Inter Ext", data: await readFile(path.join(FONT_DIR, `inter-${set}-${weight}-normal.woff`)), weight, style: "normal" as const })))));

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200">
      <circle cx="100" cy="100" r="100" fill={GREEN} />
      <g transform="translate(43 43) scale(0.57)" fill="none">
        <rect x="28" y="28" width="98" height="98" rx="22" stroke={INK} strokeWidth="26" />
        <rect x="74" y="74" width="98" height="98" rx="22" stroke={INK} strokeWidth="26" />
        <path d="M104 74H148" stroke={GREEN} strokeWidth="40" /><path d="M100 74H152" stroke={INK} strokeWidth="26" />
        <path d="M52 126H96" stroke={GREEN} strokeWidth="40" /><path d="M48 126H100" stroke={INK} strokeWidth="26" />
      </g>
    </svg>
  );
}

const Kicker = ({ text }: { text: string }) => text ? <div style={{ display: "flex", fontSize: 30, fontWeight: 600, letterSpacing: 5, color: GREEN, textTransform: "uppercase" }}>{text}</div> : null;
const fit = (s: string, big: number, small: number, at = 34) => (s.length > at ? small : big);

function Frame({ children, cta, footer = true }: { children: React.ReactNode; cta: string; footer?: boolean }) {
  return (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: INK, color: "#fff", fontFamily: "Inter, Inter Ext", position: "relative", overflow: "hidden" }}>
      {/* Soft green light, top right and bottom left */}
      <div style={{ position: "absolute", top: -320, right: -260, width: 900, height: 900, borderRadius: 900, background: "radial-gradient(circle, rgba(0,196,106,.28) 0%, rgba(0,196,106,0) 65%)" }} />
      <div style={{ position: "absolute", bottom: -380, left: -300, width: 900, height: 900, borderRadius: 900, background: "radial-gradient(circle, rgba(0,196,106,.14) 0%, rgba(0,196,106,0) 65%)" }} />
      <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "72px 80px 0" }}>
        <Mark size={64} />
        <div style={{ display: "flex", fontSize: 50, fontWeight: 800, letterSpacing: -2 }}>knotfy</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "0 80px", position: "relative" }}>{children}</div>
      {footer && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 80px 80px" }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 600, color: SOFT }}>knotfy.com</div>
          <div style={{ display: "flex", alignItems: "center", height: 84, padding: "0 40px", borderRadius: 84, background: GREEN, color: INK, fontSize: 32, fontWeight: 800 }}>{cta || "Start free"} →</div>
        </div>
      )}
    </div>
  );
}

function Statement({ c }: { c: PostCopy }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: 34 }}>
      <Kicker text={c.kicker} />
      <div style={{ display: "flex", fontSize: fit(c.headline, 112, 92), fontWeight: 800, lineHeight: 1.02, letterSpacing: -4.5 }}>{c.headline}</div>
      <div style={{ display: "flex", fontSize: 40, lineHeight: 1.35, color: SOFT, maxWidth: 860 }}>{c.sub}</div>
    </div>
  );
}

function Steps({ c }: { c: PostCopy }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: 30 }}>
      <Kicker text={c.kicker} />
      <div style={{ display: "flex", fontSize: fit(c.headline, 92, 78), fontWeight: 800, lineHeight: 1.04, letterSpacing: -3.5 }}>{c.headline}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 18 }}>
        {c.points.slice(0, 3).map((p, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 28, padding: "28px 34px", borderRadius: 34, background: "rgba(255,255,255,.06)", border: "2px solid rgba(255,255,255,.08)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 66, height: 66, borderRadius: 66, background: GREEN, color: INK, fontSize: 34, fontWeight: 800 }}>{i + 1}</div>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 600, flex: 1 }}>{p}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ c }: { c: PostCopy }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: 26 }}>
      <Kicker text={c.kicker} />
      <div style={{ display: "flex", fontSize: fit(c.stat, 250, 170, 7), fontWeight: 800, lineHeight: 0.95, letterSpacing: -10, color: GREEN }}>{c.stat || "1 tap"}</div>
      <div style={{ display: "flex", fontSize: fit(c.headline, 76, 64), fontWeight: 800, lineHeight: 1.06, letterSpacing: -2.5 }}>{c.headline}</div>
      <div style={{ display: "flex", fontSize: 38, lineHeight: 1.35, color: SOFT, maxWidth: 860 }}>{c.sub}</div>
    </div>
  );
}

function Phone({ c, shot }: { c: PostCopy; shot: string | null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingTop: 54 }}>
      <Kicker text={c.kicker} />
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

export async function renderPost(o: { layout: Layout; copy: PostCopy; screenshot?: string | null; headers?: Record<string, string> }) {
  const body = o.layout === "steps" ? <Steps c={o.copy} /> : o.layout === "stat" ? <Stat c={o.copy} /> : o.layout === "phone" ? <Phone c={o.copy} shot={o.screenshot ?? null} /> : <Statement c={o.copy} />;
  // The phone layout's bottom bar sits over the phone: give it a fade so the button stays readable.
  const tree = o.layout === "phone"
    ? <div style={{ display: "flex", position: "relative", width: W, height: H }}><Frame cta={o.copy.cta} footer={false}>{body}</Frame><div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 330, background: "linear-gradient(180deg, rgba(6,20,12,0) 0%, rgba(6,20,12,.92) 55%, #06140c 100%)", display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "0 80px 80px" }}><div style={{ display: "flex", fontSize: 34, fontWeight: 600, color: SOFT }}>knotfy.com</div><div style={{ display: "flex", alignItems: "center", height: 84, padding: "0 40px", borderRadius: 84, background: GREEN, color: INK, fontSize: 32, fontWeight: 800 }}>{o.copy.cta || "Start free"} →</div></div></div>
    : <Frame cta={o.copy.cta}>{body}</Frame>;
  return new ImageResponse(tree, { width: W, height: H, fonts: await loadFonts(), headers: o.headers });
}
