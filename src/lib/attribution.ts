import "server-only";
import { cookies, headers } from "next/headers";

export const SOURCES = ["instagram", "tiktok", "whatsapp", "facebook", "x", "google", "knotfy", "direct", "other"] as const;
export type Source = (typeof SOURCES)[number];

const ALIAS: Record<string, Source> = {
  ig: "instagram", instagram: "instagram", insta: "instagram",
  tt: "tiktok", tiktok: "tiktok",
  wa: "whatsapp", whatsapp: "whatsapp", status: "whatsapp", wastatus: "whatsapp",
  fb: "facebook", facebook: "facebook",
  x: "x", twitter: "x",
  google: "google", seo: "google",
  trustpage: "knotfy", paused: "knotfy", explore: "knotfy", referral: "knotfy",
};

export function classify(ft: { s?: string; a?: string; r?: string }): Source {
  const s = (ft.s ?? "").toLowerCase();
  if (s) return ALIAS[s] ?? "other";
  if (ft.a && (SOURCES as readonly string[]).includes(ft.a)) return ft.a as Source;
  const r = (ft.r ?? "").toLowerCase();
  if (!r) return "direct";
  if (/instagram\.com$|(^|\.)ig\.me$/.test(r)) return "instagram";
  if (/tiktok\.com$/.test(r)) return "tiktok";
  if (/(^|\.)facebook\.com$|fb\.me$/.test(r)) return "facebook";
  if (/^t\.co$|(^|\.)x\.com$|twitter\.com$/.test(r)) return "x";
  if (/(^|\.)google\./.test(r)) return "google";
  if (/wa\.me$|whatsapp\.com$|l\.wl\.co$/.test(r)) return "whatsapp";
  return "other";
}

/** Everything we store about where a signup came from. Rough IP location only (city level, from the host's edge headers). */
export async function signupAttribution() {
  const c = await cookies(), h = await headers();
  let ft: { s?: string; c?: string; a?: string; r?: string } = {};
  try { const raw = c.get("al_ft")?.value; if (raw) ft = JSON.parse(Buffer.from(raw, "base64url").toString()); } catch {}
  const num = (v: string | null) => (v && !Number.isNaN(parseFloat(v)) ? parseFloat(v) : null);
  const city = h.get("x-vercel-ip-city");
  const ua = h.get("user-agent") ?? "";
  return {
    signupSource: classify(ft),
    signupReferrer: ft.r || null,
    signupCampaign: ft.c || (ft.s && !ALIAS[ft.s.toLowerCase()] ? ft.s : null) || null,
    signupDevice: /Mobi|Android|iPhone/i.test(ua) ? "mobile" : /iPad|Tablet/i.test(ua) ? "tablet" : "desktop",
    signupCountry: h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry"),
    signupRegion: h.get("x-vercel-ip-country-region"),
    signupCity: city ? decodeURIComponent(city) : null,
    signupLat: num(h.get("x-vercel-ip-latitude")),
    signupLon: num(h.get("x-vercel-ip-longitude")),
    campaign: c.get("kn_camp")?.value?.replace(/[^a-z0-9-]/g, "").slice(0, 40) || null,
  };
}
