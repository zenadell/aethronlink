import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "./db";

/**
 * A private, read-only link to the operations log, so the founder (or Claude, helping them) can read
 * what happened without opening Vercel. Only a hash of the token is stored; it expires after 90 days
 * and can be revoked in Admin → Logs. It gives access to the log only, nothing else.
 */
const KEY = "logs:token";
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createLogToken() {
  const token = randomBytes(24).toString("hex");
  const exp = Date.now() + 90 * 864e5;
  await db.setting.upsert({ where: { key: KEY }, update: { value: JSON.stringify({ hash: hash(token), exp }) }, create: { key: KEY, value: JSON.stringify({ hash: hash(token), exp }) } });
  return { token, exp };
}

export async function revokeLogToken() {
  await db.setting.deleteMany({ where: { key: KEY } });
}

export async function logTokenInfo(): Promise<{ exp: number } | null> {
  const row = await db.setting.findUnique({ where: { key: KEY } });
  if (!row) return null;
  try { const v = JSON.parse(row.value) as { exp: number }; return v.exp > Date.now() ? { exp: v.exp } : null; } catch { return null; }
}

export async function checkLogToken(token: string | null) {
  if (!token || token.length < 20) return false;
  const row = await db.setting.findUnique({ where: { key: KEY } });
  if (!row) return false;
  try {
    const v = JSON.parse(row.value) as { hash: string; exp: number };
    if (v.exp < Date.now()) return false;
    const a = Buffer.from(v.hash), b = Buffer.from(hash(token));
    return a.length === b.length && timingSafeEqual(a, b);
  } catch { return false; }
}
