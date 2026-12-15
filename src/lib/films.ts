import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { fmtMoney } from "./money";
import { effectiveDesign, pageTier } from "./page-design";

/**
 * Seller ad films (switch `films`). The dashboard only queues a job with the seller's real data; the film
 * worker on Tim's Mac (studio/pro/worker.mjs) renders it with our film engine (studio/pro/*.js) and uploads
 * the small mp4 back. Names, prices and facts come from the seller's own page, never from an AI.
 */
export const FILM_FORMATS = {
  depth: { name: "3D gallery", about: "The camera flies through your products in 3D, with soft light and depth." },
  orb: { name: "Spotlight", about: "Your best product in the spotlight while its price counts up." },
  reel: { name: "Showreel", about: "Your products one after another, quick and clean, on the beat." },
  search: { name: "Search", about: "A buyer searches for what you sell, and your shop is the answer." },
} as const;
export type FilmFormat = keyof typeof FILM_FORMATS;
export const isFilmFormat = (v: string): v is FilmFormat => v in FILM_FORMATS;

export const FILM_VOICES = { warm_female: "Warm (female)", bright_female: "Bright (female)", deep_male: "Deep (male)", upbeat_male: "Upbeat (male)", none: "No voice" } as const;
export type FilmVoice = keyof typeof FILM_VOICES;

/** What a seller may have queued or running at once, and per 30 days (admins are not limited). */
export const FILM_LIMITS = { active: 1, month: 5 };

/** Short, true facts from the seller's own page, used as the film's trust lines (the form lets them edit). */
export const FACT_MAX = 30; // longer lines don't fit the film's chips

export function defaultFacts(l: { city: string; deliveryTime: string; deliveryAreas: string; paymentMethods: string }): string[] {
  const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  // keep a list's first item ("Bank transfer, or pay on delivery" → "Bank transfer"), then drop end words until it fits
  const fit = (lead: string, s: string) => {
    if (`${lead}${s}`.length <= FACT_MAX) return `${lead}${s}`;
    const w = s.split(/,|;|\s+or\s+|\s+and\s+|\//i)[0].trim().split(/\s+/);
    while (w.length > 1 && `${lead}${w.join(" ")}`.length > FACT_MAX) w.pop();
    return `${lead}${w.join(" ")}`.slice(0, FACT_MAX).replace(/\s+(via|in|to|by|and|or|with|of|from)$/i, "");
  };
  const out: string[] = [];
  const areas = l.deliveryAreas.trim(), time = l.deliveryTime.trim();
  if (areas) out.push(/^(nationwide|anywhere|across|all|within|in|everywhere|worldwide)\b/i.test(areas) ? fit("Delivery ", low(areas)) : fit("Delivery to ", areas));
  else if (time) out.push(fit("Delivery in ", low(time)));
  // "World-wide" or "Online" in the city box is not a place to be based in
  if (l.city.trim() && !/world|online|nation|every\s?where|any\s?where|global|internet/i.test(l.city)) out.push(fit("Based in ", l.city.trim()));
  if (l.paymentMethods.trim()) out.push(fit("Pay by ", low(l.paymentMethods.trim())));
  return out.slice(0, 3);
}

/**
 * The worker's key. An admin makes it on the Ad films page; only its hash is kept here, and the Mac keeps
 * the key itself in app/.env as FILMS_WORKER_KEY. CRON_SECRET also works (local testing).
 */
const KEY_SETTING = "films:workerKeyHash";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function workerOk(req: Request) {
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/, "").trim();
  if (got.length < 20) return false;
  if (process.env.CRON_SECRET && got === process.env.CRON_SECRET) return true;
  const row = await db.setting.findUnique({ where: { key: KEY_SETTING } }).catch(() => null);
  return !!row && row.value === sha(got);
}

export const hasWorkerKey = async () => !!(await db.setting.findUnique({ where: { key: KEY_SETTING } }).catch(() => null));

/** A new key replaces the old one (the old worker stops being accepted). Shown once. */
export async function newWorkerKey() {
  const key = `kfw_${randomBytes(24).toString("base64url")}`;
  await db.setting.upsert({ where: { key: KEY_SETTING }, update: { value: sha(key) }, create: { key: KEY_SETTING, value: sha(key) } });
  return key;
}

/** Everything the worker needs to make the film, read from the seller's page. */
export async function filmBrief(linkId: string, photoIds: string[], facts: string[], voice: FilmVoice) {
  const link = await db.link.findUnique({
    where: { id: linkId },
    include: { user: true, photos: { where: { kind: "photo", id: { in: photoIds } }, select: { id: true, name: true, price: true } } },
  });
  if (!link) throw new Error("no page");
  const byId = new Map(link.photos.map((p) => [p.id, p]));
  const products = photoIds.map((id) => byId.get(id)).filter((p) => p && p.name.trim() && p.price != null)
    .map((p, i) => ({ id: `p${i + 1}`, photo: p!.id, name: p!.name.trim().slice(0, 40), price: fmtMoney(p!.price!, link.user.currency) }));
  const tier = pageTier(link.user);
  // the country sets the voice's accent: where they signed up, else their currency
  const sc = (link.user.signupCountry ?? "").toUpperCase();
  const country = /^[A-Z]{2}$/.test(sc) ? sc : ({ NGN: "NG", GHS: "GH", KES: "KE", ZAR: "ZA", GBP: "GB", USD: "US" } as Record<string, string>)[link.user.currency] ?? "";
  return {
    seller: { name: link.title.slice(0, 40), slug: link.slug, city: link.city, country },
    products,
    facts: facts.map((f) => f.trim().slice(0, FACT_MAX)).filter(Boolean).slice(0, 3),
    category: link.categoryLabel || link.category || "",
    voice: voice === "none" ? { source: "none" } : { source: "gemini", name: voice },
    tier,
    hide_branding: tier === "business" && effectiveDesign(link.design, link.user).hideBranding,
  };
}
