import "server-only";
import { randomBytes } from "node:crypto";
import { unstable_cache } from "next/cache";
import { db } from "./db";

/**
 * "Coming soon" mode. While it's on (and the launch time hasn't passed), the public website shows the
 * launch page, sign-up is closed to everyone except testers, and the dashboard only opens for admins
 * and testers. When the countdown reaches the launch time, Knotfy opens by itself.
 */
export type Launch = { soon: boolean; on: boolean; at: string | null; perk: string };
export const DEFAULT_PERK = "Early members get first pick of their name, knotfy.com/yourname, before anyone else.";

async function read(): Promise<Launch> {
  const rows = await db.setting.findMany({ where: { key: { in: ["launch:mode", "launch:at", "launch:perk"] } } }).catch(() => []);
  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? "";
  const on = get("launch:mode") === "soon";
  const at = get("launch:at") || null;
  const passed = at ? new Date(at).getTime() <= Date.now() : false;
  return { on, at, soon: on && !passed, perk: get("launch:perk") || DEFAULT_PERK };
}

/** Cached for the static website (refreshed when admin changes it). */
export const launchState = unstable_cache(read, ["launch"], { tags: ["launch"], revalidate: 60 });
/** Always fresh: sign-up, the dashboard, admin. */
export const launchNow = read;

/** Testers may use Knotfy before launch. Admins always can. */
export async function canEnterEarly(u: { email: string; role?: string | null }) {
  if (u.role === "admin") return true;
  const w = await db.waitlist.findUnique({ where: { email: u.email.toLowerCase() }, select: { tester: true } });
  return !!w?.tester;
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const newCode = () => Array.from(randomBytes(7), (b) => ALPHABET[b % ALPHABET.length]).join("");

/** Place on the list: more invites first, then who joined earlier. */
export async function positionOf(w: { refs: number; createdAt: Date }) {
  const ahead = await db.waitlist.count({ where: { OR: [{ refs: { gt: w.refs } }, { refs: w.refs, createdAt: { lt: w.createdAt } }] } });
  return ahead + 1;
}

/** A name someone reserved on the waiting list (for anyone else, it's taken). */
export async function reservedBy(slug: string) {
  if (!slug) return null;
  return db.waitlist.findFirst({ where: { handle: slug }, select: { email: true } });
}
