import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { db } from "./db";
import { newRef } from "./ref";
import { parseUA } from "./ua";

/**
 * Counting taps on a seller's button. One person is one tap per button per day: tapping again, coming back to the
 * tab, or an impatient double tap keeps the first ref instead of adding to "buyers chatted this month".
 * The person is a random id in a cookie that lasts a day, stored only as a hash made for this one seller.
 */
export const VISITOR_COOKIE = "kn_vid";
const DAY = 864e5;

/** Requests no person made: a robot, a HEAD check, or a browser loading the page before anyone taps. */
export function notAPerson(req: NextRequest) {
  const h = req.headers;
  const ua = h.get("user-agent") ?? "";
  if (req.method !== "GET" || !ua || parseUA(ua).isBot) return true;
  return /prefetch|prerender|preview/i.test(`${h.get("sec-purpose") ?? ""} ${h.get("purpose") ?? ""} ${h.get("x-purpose") ?? ""} ${h.get("x-moz") ?? ""}`) || h.has("next-router-prefetch");
}

/** Counts the tap (or finds this person's tap from today) and gives its ref. `fresh` is false when nothing was added. */
export async function countTap(req: NextRequest, t: { linkId: string; channelId?: string | null; prefix: string }) {
  const ua = parseUA(req.headers.get("user-agent") ?? "");
  const vid = req.cookies.get(VISITOR_COOKIE)?.value.slice(0, 64) || randomUUID();
  if (notAPerson(req)) return { ref: newRef(t.prefix), vid: null, fresh: false };
  const visitor = createHash("sha256").update(`${vid}:${t.linkId}`).digest("hex").slice(0, 24);
  // Same person, same button, today. Once a sale is logged on that ref, the next chat is a new one.
  const seen = await db.handoff.findFirst({
    where: { linkId: t.linkId, channelId: t.channelId ?? null, visitor, ref: { startsWith: `${t.prefix}-` }, occurredAt: { gte: new Date(Date.now() - DAY) }, sale: null },
    orderBy: { occurredAt: "desc" }, select: { ref: true },
  }).catch(() => null);
  if (seen) return { ref: seen.ref, vid, fresh: false };

  let referrer: string | null = null;
  try { const r = req.headers.get("referer"); referrer = r ? new URL(r).hostname.replace(/^www\./, "") : null; } catch {}
  const country = req.headers.get("x-vercel-ip-country") ?? req.headers.get("cf-ipcountry");
  const region = req.headers.get("x-vercel-ip-country-region");
  const cityRaw = req.headers.get("x-vercel-ip-city");
  const city = cityRaw ? decodeURIComponent(cityRaw) : null;
  let ref = newRef(t.prefix);
  for (let i = 0; i < 4; i++) {
    try {
      await db.handoff.create({ data: { linkId: t.linkId, channelId: t.channelId ?? null, ref, visitor, device: ua.device, inApp: ua.inApp, referrer, country, region, city } });
      return { ref, vid, fresh: true };
    } catch { ref = newRef(t.prefix); }
  }
  return { ref, vid, fresh: false };
}

/** Remembers the person for a day, so their next tap is known to be theirs. */
export function keepVisitor(res: NextResponse, vid: string | null) {
  if (vid) res.cookies.set(VISITOR_COOKIE, vid, { maxAge: DAY / 1000, httpOnly: true, sameSite: "lax", path: "/" });
  return res;
}
