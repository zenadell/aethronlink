import "server-only";
import { db } from "./db";

/**
 * Feature switches the founder controls from admin. When a feature is off, sellers see "coming soon"
 * and its actions refuse; admins can still use it, to test before switching it on.
 */
export const FEATURES = {
  posters: { name: "Poster maker", default: true },
  referrals: { name: "Refer & earn", default: true },
  shop: { name: "Shop button on profiles (v2)", default: false },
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
