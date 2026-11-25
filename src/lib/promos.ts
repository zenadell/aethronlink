import "server-only";
import { db } from "./db";

export type LivePromo = { id: string; title: string; body: string; ctaLabel: string; hasImage: boolean; delaySec: number; v: number };

/** The one pop-up running now for this place, newest first. */
export async function livePromo(where: "site" | "dashboard"): Promise<LivePromo | null> {
  const now = new Date();
  const p = await db.promo.findFirst({
    where: { active: true, audience: { in: [where, "both"] }, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, body: true, ctaLabel: true, delaySec: true, updatedAt: true, image: false },
  }).catch(() => null);
  if (!p) return null;
  const img = await db.promo.count({ where: { id: p.id, image: { not: null } } });
  return { id: p.id, title: p.title, body: p.body, ctaLabel: p.ctaLabel, hasImage: img > 0, delaySec: p.delaySec, v: p.updatedAt.getTime() };
}

/** Only links inside Knotfy, or full https links. */
export function cleanHref(raw: string) {
  const v = raw.trim();
  if (/^\/[a-z0-9/_\-?=&#.%]*$/i.test(v)) return v;
  try { const u = new URL(v); return u.protocol === "https:" ? u.toString() : null; } catch { return null; }
}
