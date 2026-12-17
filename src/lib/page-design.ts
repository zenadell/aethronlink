import { access, type BillingUser } from "./plans";

/**
 * Seller page customisation. Pro (and the free trial): theme, light/dark, font, buttons, button text,
 * an announcement, cover style, which sections show and their order. Business also: remove the
 * Knotfy branding and a gradient background. Curated choices only, so every page stays premium and
 * readable. If the plan lapses the page falls back to the default look; the choices are kept.
 */

export const PAGE_THEMES = {
  knotfy: { name: "Knotfy", accent: "#00a85a", btn: "#00c46a", btnInk: "#06140c", tint: "#f7f7f5", dark: "#06140c" },
  emerald: { name: "Emerald", accent: "#00a85a", btn: "#00c46a", btnInk: "#06140c", tint: "#f0f8f3", dark: "#06140c" },
  gold: { name: "Gold", accent: "#a8812c", btn: "#d9b45f", btnInk: "#14100a", tint: "#faf6ec", dark: "#14100a" },
  rose: { name: "Rose", accent: "#d63b62", btn: "#ff7a95", btnInk: "#1a0a10", tint: "#fdf1f4", dark: "#1a0a10" },
  royal: { name: "Royal", accent: "#3b63e6", btn: "#3b63e6", btnInk: "#ffffff", tint: "#eff3fe", dark: "#090f22" },
  sunset: { name: "Sunset", accent: "#e0681c", btn: "#ff8f45", btnInk: "#180c05", tint: "#fef4ec", dark: "#180c05" },
  violet: { name: "Violet", accent: "#7c4ddb", btn: "#9b6cff", btnInk: "#ffffff", tint: "#f5f0fe", dark: "#110a1f" },
  ocean: { name: "Ocean", accent: "#1452d9", btn: "linear-gradient(135deg, #0436a8, #1f6bff)", btnInk: "#ffffff", tint: "#eef3ff", dark: "#01102f", gradient: "linear-gradient(170deg, #01102f 0%, #0436a8 60%, #1f6bff 100%)" },
  jade: { name: "Jade", accent: "#0a8a4e", btn: "linear-gradient(135deg, #064d2c, #0a8a4e)", btnInk: "#ffffff", tint: "#edf7f1", dark: "#020f08", gradient: "linear-gradient(170deg, #020f08 0%, #064d2c 60%, #0a8a4e 100%)" },
  sunrise: { name: "Sunrise", accent: "#c0245e", btn: "linear-gradient(135deg, #8f1157, #ff5a3c)", btnInk: "#ffffff", tint: "#fdf1f3", dark: "#22073a", gradient: "linear-gradient(170deg, #22073a 0%, #8f1157 55%, #ff5a3c 100%)" },
  aurora: { name: "Aurora", accent: "#0b8a7e", btn: "linear-gradient(135deg, #075a63, #12b89a)", btnInk: "#ffffff", tint: "#ecf7f5", dark: "#021320", gradient: "linear-gradient(170deg, #021320 0%, #075a63 55%, #12b89a 100%)" },
  plum: { name: "Plum", accent: "#6c2bd9", btn: "linear-gradient(135deg, #3f0f7a, #6c2bd9)", btnInk: "#ffd36b", tint: "#f4effd", dark: "#12031f", gradient: "linear-gradient(170deg, #12031f 0%, #3f0f7a 60%, #6c2bd9 100%)" },
} as const;
export type PageTheme = keyof typeof PAGE_THEMES;

export const PAGE_FONTS = { modern: "Modern", elegant: "Elegant", bold: "Bold", classic: "Classic" } as const;
export type PageFont = keyof typeof PAGE_FONTS;
export const BUTTONS = { pill: "Pill", rounded: "Rounded", square: "Square" } as const;
export type ButtonStyle = keyof typeof BUTTONS;
export const SECTIONS = { socials: "Social links", gallery: "Photos", reviews: "Reviews from buyers", confirm: "What Knotfy can confirm", promises: "Your promises", safety: "Buying safely" } as const;
export type Section = keyof typeof SECTIONS;
const SECTION_KEYS = Object.keys(SECTIONS) as Section[];

/** Banner colours (when there's no banner photo, or the seller picks a colour): curated, calm, never the whole page. */
export const BANNER_FILLS = {
  theme: { name: "Your theme" },
  midnight: { name: "Midnight", glow: "#4a6bd6", bg: "linear-gradient(160deg, #0b1220 0%, #1e2a4a 100%)" },
  forest: { name: "Forest", glow: "#22b573", bg: "linear-gradient(160deg, #04140b 0%, #0a6b3f 100%)" },
  graphite: { name: "Graphite", glow: "#8a949e", bg: "linear-gradient(160deg, #151719 0%, #3b3f44 100%)" },
  ocean: { name: "Ocean", glow: "#4d8dff", bg: "linear-gradient(160deg, #01102f 0%, #0436a8 55%, #1f6bff 100%)" },
  plum: { name: "Plum", glow: "#9a5cf5", bg: "linear-gradient(160deg, #12031f 0%, #3f0f7a 60%, #6c2bd9 100%)" },
  sunset: { name: "Sunset", glow: "#ff7a5c", bg: "linear-gradient(160deg, #22073a 0%, #8f1157 55%, #ff5a3c 100%)" },
  sand: { name: "Sand", glow: "#dcbf8e", deep: "#c07a1c", bg: "linear-gradient(160deg, #f3eadb 0%, #d9bf94 100%)" },
  blush: { name: "Blush", glow: "#f0a4b8", deep: "#d8336a", bg: "linear-gradient(160deg, #fbe7ec 0%, #eba3b5 100%)" },
} as const;
export type BannerFill = keyof typeof BANNER_FILLS;

export type PageDesign = {
  theme: PageTheme; mode: "light" | "dark"; font: PageFont; button: ButtonStyle;
  // Where the main button goes. "join" (Knotfy sign-up) and "link" (the page in ctaLink) only work on Knotfy's own pages.
  ctaTo: "whatsapp" | "join" | "link"; ctaLink: string;
  cta: string; announcement: string; cover: "photo" | "plain"; stats: boolean;
  announceStyle: "bar" | "popup"; announceTitle: string;
  // The announcement's own button: its text, and where it goes (empty = the seller's WhatsApp).
  announceCta: string; announceLink: string;
  // Liquid light behind the page (Pro/Business, or given by an admin).
  liquidOn: boolean; liquidColor: string; liquidSpeed: number; liquidStrength: number; liquidSoft: number; liquidFlow: "drift" | "rise" | "swirl";
  order: Section[]; hidden: Section[];
  // Business only
  hideBranding: boolean; gradientBg: boolean;
  // Top banner (switch `banner`), for every plan: photo (if uploaded) or a colour; focal point; light top → scrim.
  bannerMode: "photo" | "color"; bannerFill: BannerFill; bannerX: number; bannerY: number; bannerLight: boolean;
};
export const BANNER_KEYS = ["bannerMode", "bannerFill", "bannerX", "bannerY", "bannerLight"] as const;

export const DEFAULT_DESIGN: PageDesign = { theme: "knotfy", mode: "light", font: "modern", button: "pill", ctaTo: "whatsapp", ctaLink: "", cta: "", announcement: "", announceStyle: "bar", announceTitle: "", announceCta: "", announceLink: "", liquidOn: false, liquidColor: "emerald", liquidSpeed: 1, liquidStrength: 0.45, liquidSoft: 60, liquidFlow: "drift", cover: "photo", stats: true, order: SECTION_KEYS, hidden: [], hideBranding: false, gradientBg: false, bannerMode: "photo", bannerFill: "theme", bannerX: 50, bannerY: 50, bannerLight: false };

/** A web address for the announcement button: https only (http upgraded, bare domains accepted), else "". */
export function cleanLink(v: unknown): string {
  let t = String(v ?? "").trim().slice(0, 300);
  if (!t) return "";
  if (!/^[a-z]+:\/\//i.test(t)) t = `https://${t}`;
  try {
    const u = new URL(t.replace(/^http:\/\//i, "https://"));
    return u.protocol === "https:" && u.hostname.includes(".") ? u.toString() : "";
  } catch { return ""; }
}

/** Refs for taps that opened a web page, not a WhatsApp chat. */
export const JOIN_PREFIX = "JN";

/** A link to Knotfy itself remembers which page sent the person, so a sign-up is credited to it. Other sites are left as they are. */
export function ownPage(href: string, slug: string): string {
  try {
    const u = new URL(href);
    if (!/^(www\.)?knotfy\.com$/i.test(u.hostname)) return href;
    if (!u.searchParams.has("src")) { u.searchParams.set("src", "profile"); u.searchParams.set("from", slug); }
    return u.toString();
  } catch { return href; }
}

/** The page the main button opens on Knotfy's own pages, or "" when it opens WhatsApp. An empty link falls back to sign-up. */
export function ctaPage(d: Pick<PageDesign, "ctaTo" | "ctaLink">, slug: string): string {
  if (d.ctaTo === "whatsapp") return "";
  return d.ctaTo === "link" && d.ctaLink ? ownPage(d.ctaLink, slug) : `/signup?src=profile&from=${encodeURIComponent(slug)}`;
}

const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

const pick = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);

/** Reads and cleans a saved design (anything unknown falls back to the default). */
export function parseDesign(raw: string | null | undefined): PageDesign {
  let j: Partial<PageDesign> = {};
  try { j = raw ? (JSON.parse(raw) as Partial<PageDesign>) : {}; } catch { j = {}; }
  const order = Array.isArray(j.order) ? j.order.filter((s): s is Section => SECTION_KEYS.includes(s as Section)) : [];
  return {
    theme: pick(j.theme, Object.keys(PAGE_THEMES) as PageTheme[], "knotfy"),
    mode: j.mode === "dark" ? "dark" : "light",
    font: pick(j.font, Object.keys(PAGE_FONTS) as PageFont[], "modern"),
    button: pick(j.button, Object.keys(BUTTONS) as ButtonStyle[], "pill"),
    ctaTo: pick(j.ctaTo, ["whatsapp", "join", "link"] as const, "whatsapp"),
    ctaLink: cleanLink(j.ctaLink),
    cta: String(j.cta ?? "").slice(0, 28),
    announcement: String(j.announcement ?? "").slice(0, 160),
    announceStyle: j.announceStyle === "popup" ? "popup" : "bar",
    announceTitle: String(j.announceTitle ?? "").slice(0, 40),
    announceCta: String(j.announceCta ?? "").slice(0, 28),
    announceLink: cleanLink(j.announceLink),
    liquidOn: !!j.liquidOn,
    liquidColor: ["emerald", "aurora", "violet", "sunset", "ocean", "gold", "rose"].includes(String(j.liquidColor)) ? String(j.liquidColor) : "emerald",
    liquidSpeed: num(j.liquidSpeed, 0.4, 2.5, 1),
    liquidStrength: num(j.liquidStrength, 0.1, 1, 0.45),
    liquidSoft: num(j.liquidSoft, 20, 120, 60),
    liquidFlow: j.liquidFlow === "rise" || j.liquidFlow === "swirl" ? j.liquidFlow : "drift",
    cover: j.cover === "plain" ? "plain" : "photo",
    stats: j.stats !== false,
    // Sections added later slot in where they belong (Reviews right after Photos), not at the very bottom.
    order: (() => { const o = [...order]; if (o.length && !o.includes("reviews")) o.splice(o.includes("gallery") ? o.indexOf("gallery") + 1 : o.length, 0, "reviews"); return [...new Set([...o, ...SECTION_KEYS])]; })(),
    hidden: Array.isArray(j.hidden) ? j.hidden.filter((s): s is Section => SECTION_KEYS.includes(s as Section)) : [],
    hideBranding: !!j.hideBranding, gradientBg: !!j.gradientBg,
    bannerMode: j.bannerMode === "color" ? "color" : "photo",
    bannerFill: pick(j.bannerFill, Object.keys(BANNER_FILLS) as BannerFill[], "theme"),
    bannerX: num(j.bannerX, 0, 100, 50), bannerY: num(j.bannerY, 0, 100, 50), bannerLight: !!j.bannerLight,
  };
}

/** Only the banner settings of a design (the banner is for every plan, so they survive the plan check). */
export const bannerOf = (d: PageDesign) => ({ bannerMode: d.bannerMode, bannerFill: d.bannerFill, bannerX: d.bannerX, bannerY: d.bannerY, bannerLight: d.bannerLight });

/** The band's colour: a curated fill, or for "theme" the theme's own gradient (or a deep wash of its accent). */
export function bannerBackground(d: PageDesign) {
  if (d.bannerFill !== "theme") return BANNER_FILLS[d.bannerFill].bg;
  const t = PAGE_THEMES[d.theme];
  if ("gradient" in t) return t.gradient;
  // A deep jewel tone of the theme with soft light from one corner: rich and crisp, never a pastel wash or a smear.
  const rgba = (c: string, a: number) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  return `radial-gradient(85% 120% at 92% 0%, ${rgba(t.accent, 0.55)} 0%, transparent 60%), radial-gradient(60% 90% at 0% 100%, rgba(0,0,0,.28) 0%, transparent 70%), linear-gradient(160deg, ${mixHex(t.accent, t.dark, 0.5)} 0%, ${mixHex(t.accent, t.dark, 0.22)} 100%)`;
}

/** The shade the band passes through on its way into the page, so it never fades to grey: brighter than a deep colour, richer than a pale one on a dark page. */
export function bannerGlow(d: PageDesign): string {
  if (d.bannerFill === "theme") return PAGE_THEMES[d.theme].accent;
  const f = BANNER_FILLS[d.bannerFill];
  return d.mode === "dark" && "deep" in f ? f.deep : f.glow;
}

/** `a` mixed into `b` by weight w (0..1), as #rrggbb. */
function mixHex(a: string, b: string, w: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v * w + y[i] * (1 - w)).toString(16).padStart(2, "0")).join("");
}

/** Which customisation a seller can use now. Trial counts as Pro. */
export function pageTier(u: BillingUser): "none" | "pro" | "business" {
  const a = access(u);
  if (!a.features) return "none";
  return a.tier === "business" ? "business" : a.tier === "pro" ? "pro" : "none";
}

/** The design that actually shows: the saved one, limited to what the seller's plan allows today. */
export function effectiveDesign(raw: string, u: BillingUser & { liquidGrant?: boolean }): PageDesign {
  const tier = pageTier(u);
  if (tier === "none") {
    const p = parseDesign(raw);
    if (!u.liquidGrant) return { ...DEFAULT_DESIGN, ...bannerOf(p) };
    return { ...DEFAULT_DESIGN, ...bannerOf(p), liquidOn: p.liquidOn, liquidColor: p.liquidColor, liquidSpeed: p.liquidSpeed, liquidStrength: p.liquidStrength, liquidSoft: p.liquidSoft, liquidFlow: p.liquidFlow };
  }
  const d = parseDesign(raw);
  return tier === "business" ? d : { ...d, hideBranding: false, gradientBg: false };
}

/** Business, light look: a soft wash of the theme's two colours from the top corners, fading to white. */
function lightGradient(a: string, b: string, tint: string, hex: (c: string, a: number) => string) {
  return [
    `radial-gradient(120% 55% at 0% 0%, ${hex(a, 0.5)} 0%, ${hex(a, 0)} 62%)`,
    `radial-gradient(110% 50% at 100% 8%, ${hex(b, 0.4)} 0%, ${hex(b, 0)} 60%)`,
    `radial-gradient(100% 45% at 50% 100%, ${hex(a, 0.28)} 0%, ${hex(a, 0)} 70%)`,
    `linear-gradient(180deg, ${tint} 0%, #ffffff 100%)`,
  ].join(", ");
}

/** CSS variables the seller page reads. */
export function designVars(d: PageDesign): Record<string, string> {
  const t = PAGE_THEMES[d.theme];
  const dark = d.mode === "dark";
  const radius = d.button === "pill" ? "999px" : d.button === "rounded" ? "18px" : "10px";
  const card = d.button === "square" ? "14px" : "24px";
  const hex = (c: string, a: number) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  return {
    // Business gradient: the theme's own when it has one, otherwise a glow of its accent colour.
    "--pg-bg": dark
      ? (d.gradientBg ? ("gradient" in t ? t.gradient : `linear-gradient(170deg, ${t.dark} 0%, ${t.dark} 38%, ${hex(t.accent, 0.55)} 100%)`) : t.dark)
      : d.gradientBg ? lightGradient(t.accent, (t.btn.match(/#[0-9a-f]{6}/gi) ?? [t.accent]).pop()!, t.tint, hex) : t.tint,
    "--pg-fade": dark ? t.dark : t.tint,
    "--pg-popup": dark ? t.dark : "#ffffff",
    // With the Business gradient (light), cards turn to frosted glass so the colour shows through.
    // With liquid light, cards stay clean and solid so the light frames the content instead of showing through it.
    "--pg-card": dark ? (d.liquidOn ? "rgba(16,20,18,.82)" : "rgba(255,255,255,.06)") : d.liquidOn ? "rgba(255,255,255,.94)" : d.gradientBg ? "rgba(255,255,255,.62)" : "#ffffff",
    "--pg-card-2": dark ? (d.liquidOn ? "rgba(255,255,255,.05)" : "rgba(255,255,255,.04)") : d.liquidOn ? "rgba(250,250,248,.94)" : d.gradientBg ? "rgba(255,255,255,.5)" : "#fafaf8",
    "--pg-ink": dark ? "#ffffff" : "#111814",
    "--pg-ink-2": dark ? "rgba(255,255,255,.8)" : "rgba(17,24,20,.78)",
    "--pg-muted": dark ? "rgba(255,255,255,.56)" : "rgba(17,24,20,.55)",
    "--pg-line": dark ? "rgba(255,255,255,.1)" : "rgba(17,24,20,.07)",
    "--pg-accent": dark && t.accent.startsWith("#") ? hex(t.accent, 1) : t.accent,
    "--pg-soft": dark ? hex(t.accent, 0.18) : hex(t.accent, 0.1),
    "--pg-accent-ink": dark ? "#ffffff" : t.accent,
    "--pg-btn": t.btn,
    "--pg-btn-ink": t.btnInk,
    "--pg-btn-shadow": t.btn.startsWith("#") ? `0 14px 34px -12px ${hex(t.btn, 0.75)}` : "0 14px 34px -14px rgba(0,0,0,.55)",
    "--pg-radius": radius,
    "--pg-card-radius": card,
  };
}
