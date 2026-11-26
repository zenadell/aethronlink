import "server-only";
import { db } from "./db";

/**
 * Feature switches the founder controls from admin. When a feature is off, sellers see "coming soon"
 * and its actions refuse; admins can still use it, to test before switching it on.
 */
export const FEATURES = {
  assistant: { name: "AI assistant & Studio", desc: "The AI that writes posts, captions and replies, and the Studio tab.", default: true, routes: ["/dashboard/studio"] },
  posters: { name: "Poster maker", desc: "Signature posters and AI redesigns for sellers.", default: true, routes: [] },
  pageDesign: { name: "Page design", desc: "Themes, fonts, buttons, announcement and sections on the seller's page.", default: true, routes: [] },
  promote: { name: "Promote", desc: "Explore listing requests, Boost ads and Top of Explore in the seller dashboard.", default: true, routes: ["/dashboard/promote"] },
  explore: { name: "Explore directory", desc: "The public directory of sellers at knotfy.com/explore.", default: true, routes: [] },
  customers: { name: "Customer book", desc: "The Customers tab built from logged sales.", default: true, routes: ["/dashboard/customers"] },
  report: { name: "Weekly report", desc: "The Weekly report tab and the Monday money email.", default: true, routes: ["/dashboard/report"] },
  referrals: { name: "Refer & earn", desc: "Referral links, invite posters and payouts.", default: true, routes: ["/dashboard/referrals"] },
  promos: { name: "Offer pop-ups", desc: "Knotfy's own offer pop-ups on the website and dashboard.", default: true, routes: [] },
  shop: { name: "Shop button (v2)", desc: "\u201cVisit my store\u201d on seller profiles.", default: false, routes: [] },
} as const;
export type Feature = keyof typeof FEATURES;

export async function featureOn(f: Feature) {
  // If the setting can't be read (database waking up), fall back to the default instead of breaking the page.
  const row = await db.setting.findUnique({ where: { key: `feature:${f}` } }).catch(() => null);
  return row ? row.value === "on" : FEATURES[f].default;
}

/** On for this user: switched on, or the user is an admin (admins preview features before launch). */
export async function featureFor(f: Feature, user: { role: string }) {
  return user.role === "admin" || (await featureOn(f));
}

export async function setFeature(f: Feature, on: boolean) {
  await db.setting.upsert({ where: { key: `feature:${f}` }, update: { value: on ? "on" : "off" }, create: { key: `feature:${f}`, value: on ? "on" : "off" } });
}

/** Every switch at once (one database read). */
export async function featureStates(): Promise<Record<Feature, boolean>> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: "feature:" } } }).catch(() => []);
  const out = {} as Record<Feature, boolean>;
  for (const f of Object.keys(FEATURES) as Feature[]) {
    const r = rows.find((x) => x.key === `feature:${f}`);
    out[f] = r ? r.value === "on" : FEATURES[f].default;
  }
  return out;
}

/** Dashboard pages behind a switch: sellers get "not found" while it's off; admins can still open it. */
export async function gate(f: Feature) {
  const { requireUser } = await import("./auth");
  const { notFound } = await import("next/navigation");
  if (!(await featureFor(f, await requireUser()))) notFound();
}
