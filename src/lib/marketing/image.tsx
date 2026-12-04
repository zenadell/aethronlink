import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { Layout, PostCopy } from "./writer";

/**
 * The "Signature" design system: drawn by our renderer (no image AI), 1080×1350 (4:5, fits Instagram,
 * Facebook, X, LinkedIn, Threads, TikTok photo posts and Status). Three independent choices make
 * hundreds of combinations that all stay premium: a LAYOUT (structure), a COLOUR (solid or gradient)
 * and a TYPE style (font pairing), plus an optional subtle background PATTERN.
 * Used for Knotfy's own posts and, with the seller's brand, for sellers' posters.
 */

const W = 1080;
/** Output sizes: 4:5 is the design size; square tightens the photo frames; Story adds safe space top and bottom for the app's own buttons. */
export const POST_SIZES = { square: 1080, portrait: 1350, story: 1920 } as const;
export type PostSize = keyof typeof POST_SIZES;
const SOFT = "rgba(255,255,255,.7)";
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

/** Type styles: the headline font (body text stays Inter for readability). */
export const TYPES = {
  modern: { head: "Inter", weight: 800, upper: false, tracking: -0.04, scale: 1 },
  elegant: { head: "Playfair", weight: 700, upper: false, tracking: -0.02, scale: 1.02 },
  bold: { head: "Anton", weight: 400, upper: true, tracking: 0.005, scale: 1.08 },
  classic: { head: "DM Serif", weight: 400, upper: false, tracking: -0.015, scale: 1.04 },
  playful: { head: "Inter", weight: 800, upper: false, tracking: -0.04, scale: 1, kicker: "Pacifico" },
} as const;
export type TypeStyle = keyof typeof TYPES;
export const isType = (v: unknown): v is TypeStyle => typeof v === "string" && v in TYPES;

export const PATTERNS = ["none", "dots", "grid", "diagonal", "rings"] as const;
export type Pattern = (typeof PATTERNS)[number];
export const isPattern = (v: unknown): v is Pattern => typeof v === "string" && (PATTERNS as readonly string[]).includes(v);

/** Whose post it is. Without one, it's Knotfy's own (logo mark + "knotfy", knotfy.com). */
export type Brand = { name: string; logo: string | null; link: string };
export type SignatureCopy = PostCopy & { price?: string; oldPrice?: string };
export type SignatureLayout = Layout | "product" | "magazine" | "arch" | "duo" | "badge" | "minimal" | "menu" | "event";

/* ── Fonts: Inter always; the headline font only when the type style needs it ── */
const FONT_DIR = path.join(process.cwd(), "src/lib/posters/fonts");
type Font = { name: string; data: Buffer; weight: 400 | 600 | 700 | 800; style: "normal" };
const cache = new Map<string, Promise<Font[]>>();
const load = (key: string, files: [string, string, Font["weight"]][]) => {
  if (!cache.has(key)) cache.set(key, Promise.all(files.map(async ([name, file, weight]) => ({ name, data: await readFile(path.join(FONT_DIR, file)), weight, style: "normal" as const }))));
  return cache.get(key)!;
};
// Each family twice: latin, and latin-ext as "<name> Ext" (it carries the naira sign ₦).
const both = (name: string, base: string, weight: Font["weight"]): [string, string, Font["weight"]][] => [[name, `${base}-latin-${weight}-normal.woff`, weight], [`${name} Ext`, `${base}-latin-ext-${weight}-normal.woff`, weight]];
const INTER = () => load("inter", ([400, 600, 800] as const).flatMap((w) => both("Inter", "inter", w)));
const EXTRA: Record<string, () => Promise<Font[]>> = {
  Playfair: () => load("playfair", both("Playfair", "playfair-display", 700)),
  Anton: () => load("anton", both("Anton", "anton", 400)),
  "DM Serif": () => load("dmserif", both("DM Serif", "dm-serif-display", 400)),
  Pacifico: () => load("pacifico", both("Pacifico", "pacifico", 400)),
};
async function fontsFor(type: TypeStyle): Promise<Font[]> {
  const t = TYPES[type];
  const extra: string[] = [t.head, "kicker" in t ? t.kicker : ""].filter((f) => f in EXTRA);
  return (await Promise.all([INTER(), ...extra.map((f) => EXTRA[f]())])).flat();
}

type Theme = { accent: string; bg: string; on: string; gradient?: string };
type S = { t: Theme; ty: (typeof TYPES)[TypeStyle] };
const fam = (f: string) => `${f}, ${f} Ext, Inter, Inter Ext`;
const glow = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const fit = (s: string, big: number, small: number, at = 34) => (s.length > at ? small : big);

/** Headline text in the type style's font. */
function Head({ s, text, size, color, center, max }: { s: S; text: string; size: number; color?: string; center?: boolean; max?: number }) {
  const px = Math.round(size * s.ty.scale);
  return <div style={{ display: "flex", fontFamily: fam(s.ty.head), fontWeight: s.ty.weight, fontSize: px, lineHeight: s.ty.upper ? 0.98 : 1.04, letterSpacing: px * s.ty.tracking, textTransform: s.ty.upper ? "uppercase" : "none", color: color ?? "#fff", textAlign: center ? "center" : "left", justifyContent: center ? "center" : "flex-start", ...(max ? { maxWidth: max } : {}) }}>{text}</div>;
}
function Kicker({ s, text, center }: { s: S; text: string; center?: boolean }) {
  if (!text) return null;
  const script = "kicker" in s.ty;
  return <div style={{ display: "flex", justifyContent: center ? "center" : "flex-start", fontFamily: script ? fam("Pacifico") : fam("Inter"), fontSize: script ? 44 : 30, fontWeight: script ? 400 : 600, letterSpacing: script ? 0 : 5, color: s.t.accent, textTransform: script ? "none" : "uppercase" }}>{text}</div>;
}
const Sub = ({ text, center, size = 38 }: { text: string; center?: boolean; size?: number }) => (text ? <div style={{ display: "flex", fontSize: size, lineHeight: 1.35, color: SOFT, maxWidth: 880, textAlign: center ? "center" : "left", justifyContent: center ? "center" : "flex-start" }}>{text}</div> : null);
function Price({ c, s, center, size = 88 }: { c: SignatureCopy; s: S; center?: boolean; size?: number }) {
  if (!c.price) return null;
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 24, justifyContent: center ? "center" : "flex-start" }}>
      <div style={{ display: "flex", fontSize: size, fontWeight: 800, letterSpacing: -3, color: s.t.accent }}>{c.price}</div>
      {c.oldPrice ? <div style={{ display: "flex", fontSize: size * 0.5, color: SOFT, textDecoration: "line-through" }}>{c.oldPrice}</div> : null}
    </div>
  );
}
// eslint-disable-next-line @next/next/no-img-element
const Img = ({ src, w, h, style }: { src: string; w: number; h: number; style?: React.CSSProperties }) => <img src={src} width={w} height={h} style={{ width: w, height: h, objectFit: "cover", ...style }} alt="" />;
const Empty = ({ w, h, r }: { w: number; h: number; r: number }) => <div style={{ display: "flex", width: w, height: h, borderRadius: r, background: "rgba(255,255,255,.07)" }} />;

/* ── Background pattern: subtle, behind everything ── */
function PatternLayer({ p, t, H }: { p: Pattern; t: Theme; H: number }) {
  const line = "rgba(255,255,255,.07)";
  if (p === "dots") return <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex", backgroundImage: `radial-gradient(circle, rgba(255,255,255,.13) 2.2px, transparent 2.6px)`, backgroundSize: "34px 34px" }} />;
  if (p === "grid") return <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex", backgroundImage: `linear-gradient(${line} 1.5px, transparent 1.5px), linear-gradient(90deg, ${line} 1.5px, transparent 1.5px)`, backgroundSize: "72px 72px" }} />;
  if (p === "diagonal") return <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex", backgroundImage: `repeating-linear-gradient(135deg, ${line} 0px, ${line} 2px, transparent 2px, transparent 28px)` }} />;
  if (p === "rings") return (
    <svg width={W} height={H} style={{ position: "absolute", top: 0, left: 0 }}>
      {[180, 300, 420, 540, 660, 780].map((r) => <circle key={r} cx={W - 60} cy={120} r={r} fill="none" stroke={glow(t.accent === "#ffffff" ? "#ffffff" : t.accent, 0.12)} strokeWidth="2" />)}
    </svg>
  );
  return null;
}

/* ── Header (logo + name) and footer (link + button) ── */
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
function Header({ brand, t, center, safe = 0 }: { brand: Brand | null; t: Theme; center?: boolean; safe?: number }) {
  const wrap = { display: "flex", alignItems: "center", justifyContent: center ? "center" : "flex-start", gap: 20, padding: `${72 + safe * 170}px 80px 0`, position: "relative" } as const;
  if (!brand) return <div style={wrap}><KnotfyMark size={64} t={t} /><div style={{ display: "flex", fontSize: 50, fontWeight: 800, letterSpacing: -2 }}>knotfy</div></div>;
  const initials = brand.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "★";
  return (
    <div style={wrap}>
      {brand.logo
        ? <Img src={brand.logo} w={72} h={72} style={{ borderRadius: 72, border: `3px solid ${t.accent}` }} />
        : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 72, height: 72, borderRadius: 72, background: t.accent, color: t.on, fontSize: 30, fontWeight: 800 }}>{initials}</div>}
      <div style={{ display: "flex", fontSize: brand.name.length > 18 ? 36 : 44, fontWeight: 800, letterSpacing: -1.5 }}>{brand.name}</div>
    </div>
  );
}
function Footer({ cta, link, t, overlay, center, safe = 0 }: { cta: string; link: string; t: Theme; overlay?: boolean; center?: boolean; safe?: number }) {
  const bottom = 80 + safe * 250;
  const url = <div style={{ display: "flex", flexShrink: 1, marginRight: 24, fontSize: link.length > 30 ? 26 : link.length > 22 ? 30 : 34, fontWeight: 600, color: SOFT }}>{link}</div>;
  const btn = <div style={{ display: "flex", alignItems: "center", height: 84, padding: "0 40px", borderRadius: 84, background: t.accent, color: t.on, fontSize: 32, fontWeight: 800, gap: 14 }}>{cta || "Order now"}<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke={t.on} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></div>;
  if (center) return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22, padding: `0 80px ${bottom - 10}px`, position: "relative" }}>{btn}{url}</div>;
  // url and button as direct children (a fragment here stops the renderer spacing them apart).
  if (!overlay) return <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: W, padding: `0 80px ${bottom}px`, position: "relative" }}>{url}{btn}</div>;
  return <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 330, background: `linear-gradient(180deg, ${t.bg}00 0%, ${t.bg}eb 55%, ${t.bg} 100%)`, display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: `0 80px ${bottom}px` }}>{url}{btn}</div>;
}

/* ── Layouts ── */
/** v: photo-frame height scale (square posters have less height); mid: centre the content vertically (Story). */
type P = { c: SignatureCopy; s: S; photos: string[]; H: number; v: number; mid: boolean };
const px = (n: number, v: number) => Math.round(n * v);
const midStyle = (mid: boolean): React.CSSProperties => (mid ? { justifyContent: "center" } : {});
const col = (gap: number, extra?: React.CSSProperties): React.CSSProperties => ({ display: "flex", flexDirection: "column", gap, ...extra });

/** Big words. */
const Statement = ({ c, s }: P) => (
  <div style={col(34, { justifyContent: "center", flex: 1 })}>
    <Kicker s={s} text={c.kicker} />
    <Head s={s} text={c.headline} size={fit(c.headline, 112, 92)} />
    <Sub text={c.sub} />
    <Price c={c} s={s} />
  </div>
);
/** Centred, quiet, lots of space. */
const Minimal = ({ c, s }: P) => (
  <div style={col(30, { justifyContent: "center", alignItems: "center", flex: 1 })}>
    <div style={{ display: "flex", width: 90, height: 4, borderRadius: 4, background: s.t.accent }} />
    <Kicker s={s} text={c.kicker} center />
    <Head s={s} text={c.headline} size={fit(c.headline, 100, 84)} center max={900} />
    <Sub text={c.sub} center />
    <Price c={c} s={s} center />
  </div>
);
/** 3 numbered steps. */
const Steps = ({ c, s }: P) => (
  <div style={col(30, { justifyContent: "center", flex: 1 })}>
    <Kicker s={s} text={c.kicker} />
    <Head s={s} text={c.headline} size={fit(c.headline, 92, 78)} />
    <div style={col(22, { marginTop: 18 })}>
      {c.points.slice(0, 3).map((p, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 28, padding: "28px 34px", borderRadius: 34, background: "rgba(255,255,255,.07)", border: "2px solid rgba(255,255,255,.09)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 66, height: 66, borderRadius: 66, background: s.t.accent, color: s.t.on, fontSize: 34, fontWeight: 800 }}>{i + 1}</div>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 600, flex: 1 }}>{p}</div>
        </div>
      ))}
    </div>
  </div>
);
/** One huge offer. */
const Stat = ({ c, s }: P) => (
  <div style={col(26, { justifyContent: "center", flex: 1 })}>
    <Kicker s={s} text={c.kicker} />
    <Head s={s} text={c.stat || c.price || "NEW"} size={fit(c.stat || "", 250, 170, 7)} color={s.t.accent} />
    <Head s={s} text={c.headline} size={fit(c.headline, 74, 62)} />
    <Sub text={c.sub} />
  </div>
);
/** Product photo in a big rounded card, price tag over its corner. */
const Product = ({ c, s, photos, v, mid }: P) => (
  <div style={col(0, { flex: 1, paddingTop: 44, ...midStyle(mid) })}>
    <div style={{ display: "flex", position: "relative", width: 920, height: px(640, v) }}>
      <div style={{ display: "flex", width: 920, height: px(640, v), borderRadius: 48, overflow: "hidden", border: "2px solid rgba(255,255,255,.09)" }}>{photos[0] ? <Img src={photos[0]} w={920} h={px(640, v)} /> : <Empty w={920} h={px(640, v)} r={48} />}</div>
      {c.price ? (
        <div style={{ position: "absolute", right: 28, bottom: -38, display: "flex", flexDirection: "column", alignItems: "flex-end", padding: "18px 34px", borderRadius: 32, background: s.t.accent, color: s.t.on, boxShadow: "0 20px 50px rgba(0,0,0,.45)" }}>
          {c.oldPrice ? <div style={{ display: "flex", fontSize: 28, fontWeight: 600, textDecoration: "line-through", opacity: 0.7 }}>{c.oldPrice}</div> : null}
          <div style={{ display: "flex", fontSize: 58, fontWeight: 800, letterSpacing: -2 }}>{c.price}</div>
        </div>
      ) : null}
    </div>
    <div style={col(18, { marginTop: px(64, Math.sqrt(v)) })}>
      <Kicker s={s} text={c.kicker} />
      <Head s={s} text={c.headline} size={fit(c.headline, 78, 64, 28)} />
      <Sub text={c.sub} size={34} />
    </div>
  </div>
);
/** Magazine cover: the photo fills the top and fades into the colour; words sit on the fade. */
const Magazine = ({ c, s, photos, H }: P) => (
  <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex", flexDirection: "column", background: s.t.bg }}>
    {/* Solid base: the photo fades into one even colour, even on gradient themes */}
    <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: W, height: Math.round(H * (2 / 3)) }}>
      {photos[0] ? <Img src={photos[0]} w={W} h={Math.round(H * (2 / 3))} /> : <Empty w={W} h={Math.round(H * (2 / 3))} r={0} />}
      <div style={{ position: "absolute", top: 0, left: 0, width: W, height: Math.round(H * (2 / 3)), display: "flex", background: `linear-gradient(180deg, ${s.t.bg}99 0%, ${s.t.bg}00 22%, ${s.t.bg}00 50%, ${s.t.bg} 100%)` }} />
    </div>
    <div style={col(18, { position: "absolute", left: 80, right: 80, bottom: H > 1500 ? 200 + 240 : 200 })}>
      <Kicker s={s} text={c.kicker} />
      <Head s={s} text={c.headline} size={fit(c.headline, 96, 80, 26)} />
      <div style={{ display: "flex", alignItems: "center", gap: 30 }}><Price c={c} s={s} size={72} /></div>
      <Sub text={c.sub} size={34} />
    </div>
  </div>
);
/** Arch: the photo in a tall arched frame, centred, elegant. */
const Arch = ({ c, s, photos, v, mid }: P) => (
  <div style={col(26, { flex: 1, alignItems: "center", paddingTop: 36, ...midStyle(mid) })}>
    <div style={{ display: "flex", width: px(560, v), height: px(640, v), borderRadius: `${px(280, v)}px ${px(280, v)}px 36px 36px`, overflow: "hidden", border: `4px solid ${s.t.accent}` }}>{photos[0] ? <Img src={photos[0]} w={px(560, v)} h={px(640, v)} /> : <Empty w={px(560, v)} h={px(640, v)} r={0} />}</div>
    <Kicker s={s} text={c.kicker} center />
    <Head s={s} text={c.headline} size={fit(c.headline, 72, 60, 26)} center max={900} />
    <Price c={c} s={s} center size={64} />
  </div>
);
/** Two photos side by side (or one photo twice as wide). */
const Duo = ({ c, s, photos, v, mid }: P) => (
  <div style={col(26, { flex: 1, paddingTop: 40, ...midStyle(mid) })}>
    <div style={{ display: "flex", gap: 20 }}>
      {[0, 1].map((i) => <div key={i} style={{ display: "flex", width: 450, height: px(600, v), borderRadius: 40, overflow: "hidden", marginTop: i ? px(60, v) : 0 }}>{photos[i] ?? photos[0] ? <Img src={(photos[i] ?? photos[0])!} w={450} h={px(600, v)} /> : <Empty w={450} h={px(600, v)} r={40} />}</div>)}
    </div>
    <Kicker s={s} text={c.kicker} />
    <Head s={s} text={c.headline} size={fit(c.headline, 74, 62, 26)} />
    <Price c={c} s={s} size={64} />
  </div>
);
/** Round photo with a big circular price badge. */
const Badge = ({ c, s, photos, v, mid }: P) => (
  <div style={col(30, { flex: 1, alignItems: "center", paddingTop: 30, ...midStyle(mid) })}>
    <div style={{ display: "flex", position: "relative", width: px(640, v), height: px(640, v) }}>
      <div style={{ display: "flex", width: px(640, v), height: px(640, v), borderRadius: 640, overflow: "hidden", border: "2px solid rgba(255,255,255,.12)" }}>{photos[0] ? <Img src={photos[0]} w={px(640, v)} h={px(640, v)} /> : <Empty w={px(640, v)} h={px(640, v)} r={640} />}</div>
      <div style={{ position: "absolute", right: -40, top: -10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: 270, height: 270, borderRadius: 270, background: s.t.accent, color: s.t.on, boxShadow: "0 24px 60px rgba(0,0,0,.45)", transform: "rotate(-8deg)" }}>
        {c.stat ? <div style={{ display: "flex", fontSize: c.stat.length > 6 ? 54 : 70, fontWeight: 800, letterSpacing: -2, lineHeight: 1 }}>{c.stat}</div> : null}
        {c.price ? <div style={{ display: "flex", fontSize: c.stat ? 34 : 54, fontWeight: 800, letterSpacing: -1 }}>{c.price}</div> : null}
        {c.oldPrice ? <div style={{ display: "flex", fontSize: 26, fontWeight: 600, textDecoration: "line-through", opacity: 0.7 }}>{c.oldPrice}</div> : null}
      </div>
    </div>
    <Kicker s={s} text={c.kicker} center />
    <Head s={s} text={c.headline} size={fit(c.headline, 72, 60, 26)} center max={900} />
  </div>
);
/** Price list / menu: "Item | ₦price" rows with dotted leaders. */
const Menu = ({ c, s }: P) => (
  <div style={col(22, { flex: 1, justifyContent: "center" })}>
    <Kicker s={s} text={c.kicker} />
    <Head s={s} text={c.headline} size={fit(c.headline, 88, 74)} />
    <div style={col(6, { marginTop: 24 })}>
      {c.points.slice(0, 6).map((p, i) => {
        const [name, cost] = p.split("|").map((x) => x.trim());
        return (
          <div key={i} style={{ display: "flex", alignItems: "flex-end", gap: 16, padding: "18px 0" }}>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 600 }}>{name}</div>
            <div style={{ display: "flex", flex: 1, height: 2, marginBottom: 14, backgroundImage: "radial-gradient(circle, rgba(255,255,255,.35) 1.6px, transparent 2px)", backgroundSize: "14px 4px" }} />
            {cost ? <div style={{ display: "flex", fontSize: 40, fontWeight: 800, color: s.t.accent }}>{cost}</div> : null}
          </div>
        );
      })}
    </div>
    <Sub text={c.sub} size={32} />
  </div>
);
/** Event: date, title and the details (venue, time…) as rows with a marker. */
const Event = ({ c, s }: P) => (
  <div style={col(26, { flex: 1, justifyContent: "center" })}>
    {c.stat ? <div style={{ display: "flex", alignSelf: "flex-start", padding: "14px 28px", borderRadius: 20, border: `3px solid ${s.t.accent}`, color: s.t.accent, fontSize: 36, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase" }}>{c.stat}</div> : null}
    <Kicker s={s} text={c.kicker} />
    <Head s={s} text={c.headline} size={fit(c.headline, 104, 86)} />
    <div style={col(14, { marginTop: 10 })}>
      {c.points.slice(0, 3).map((p, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 38, color: SOFT }}><div style={{ display: "flex", width: 16, height: 16, borderRadius: 16, background: s.t.accent }} />{p}</div>)}
    </div>
    <Price c={c} s={s} size={72} />
  </div>
);
/** Knotfy's own posts: a screenshot in a phone frame. */
const Phone = ({ c, s, photos }: P) => (
  <div style={col(0, { flex: 1, paddingTop: 54 })}>
    <Kicker s={s} text={c.kicker} />
    <div style={{ display: "flex", marginTop: 20 }}><Head s={s} text={c.headline} size={fit(c.headline, 78, 66)} /></div>
    <div style={{ display: "flex", justifyContent: "center", flex: 1, marginTop: 44, position: "relative" }}>
      <div style={{ display: "flex", position: "absolute", top: 0, width: 520, height: 1060, borderRadius: 78, background: "#0b0f0d", border: "14px solid #1d2521", boxShadow: "0 40px 120px rgba(0,0,0,.55)", overflow: "hidden" }}>
        {photos[0] ? <Img src={photos[0]} w={492} h={1032} style={{ objectPosition: "top" }} /> : <div style={{ display: "flex", flex: 1, background: "#111" }} />}
        <div style={{ position: "absolute", top: 18, left: 186, width: 120, height: 34, borderRadius: 34, background: "#000" }} />
      </div>
    </div>
  </div>
);

const BODIES: Record<SignatureLayout, (p: P) => React.ReactElement> = { statement: Statement, minimal: Minimal, steps: Steps, stat: Stat, product: Product, magazine: Magazine, arch: Arch, duo: Duo, badge: Badge, menu: Menu, event: Event, phone: Phone };
/** Layouts that show the seller's product photo (they need one). */
export const PHOTO_LAYOUTS: SignatureLayout[] = ["product", "magazine", "arch", "duo", "badge"];

export async function renderPost(o: { layout: SignatureLayout; copy: SignatureCopy; screenshot?: string | null; photos?: string[]; brand?: Brand | null; accent?: Accent; type?: TypeStyle; pattern?: Pattern; headers?: Record<string, string>; size?: PostSize }) {
  const H = POST_SIZES[o.size ?? "portrait"];
  const v = H < 1350 ? 0.62 : 1, mid = H > 1350, safe = H > 1350 ? 1 : 0;
  const t: Theme = ACCENTS[o.accent ?? "emerald"];
  const type: TypeStyle = o.type ?? "modern";
  const s: S = { t, ty: TYPES[type] };
  const photos = (o.photos?.length ? o.photos : o.screenshot ? [o.screenshot] : []).filter(Boolean);
  const brand = o.brand ?? null;
  const link = brand?.link ?? "knotfy.com";
  const Body = BODIES[o.layout] ?? Statement;
  const centered = o.layout === "minimal" || o.layout === "arch" || o.layout === "badge";
  const fullBleed = o.layout === "magazine";
  const tree = (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: t.gradient ?? t.bg, color: "#fff", fontFamily: fam("Inter"), position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", top: -320, right: -260, width: 900, height: 900, borderRadius: 900, background: `radial-gradient(circle, ${glow(t.accent, 0.28)} 0%, ${glow(t.accent, 0)} 65%)` }} />
      <div style={{ position: "absolute", bottom: -380, left: -300, width: 900, height: 900, borderRadius: 900, background: `radial-gradient(circle, ${glow(t.accent, 0.14)} 0%, ${glow(t.accent, 0)} 65%)` }} />
      <PatternLayer p={o.pattern ?? "none"} t={t} H={H} />
      {fullBleed ? <Body c={o.copy} s={s} photos={photos} H={H} v={v} mid={mid} /> : null}
      <Header brand={brand} t={t} center={centered} safe={safe} />
      {fullBleed ? <div style={{ display: "flex", flex: 1 }} /> : <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "0 80px", position: "relative" }}><Body c={o.copy} s={s} photos={photos} H={H} v={v} mid={mid} /></div>}
      <Footer cta={o.copy.cta} link={link} t={t} overlay={o.layout === "phone"} center={centered} safe={safe} />
    </div>
  );
  return new ImageResponse(tree, { width: W, height: H, fonts: await fontsFor(type), headers: o.headers });
}
