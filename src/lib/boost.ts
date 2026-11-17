import "server-only";
import { db } from "./db";
import { deliver } from "./mail";
import { fmtMoney } from "./money";

export const BOOST_PRESETS = [500000, 1000000, 2500000, 5000000]; // kobo: ₦5k, ₦10k, ₦25k, ₦50k
export const BOOST_MIN = 500000;
export const BOOST_FEE = 0.15; // our service share; the rest is ad spend
export const BOOST_DAYS = [3, 7, 14];

export const split = (total: number, fee = BOOST_FEE) => { const adSpend = Math.round(total * (1 - fee)); return { adSpend, fee: total - adSpend }; };

/**
 * Honest, conservative ranges for Nigerian Instagram/Facebook traffic. Shown as estimates, never promises.
 * Roughly ₦8–₦25 per 1,000 impressions → reach, and ₦60–₦180 per link tap.
 */
export function estimate(adSpendKobo: number) {
  const n = adSpendKobo / 100;
  return { reach: [Math.round((n / 25) * 1000 * 0.6), Math.round((n / 8) * 1000 * 0.6)], taps: [Math.round(n / 180), Math.round(n / 60)] };
}

/** Called by the payment callback, the webhook and the local test checkout. Safe to call twice. */
export async function markBoostPaid(boostId: string, reference: string) {
  const b = await db.boost.findUnique({ where: { id: boostId }, include: { link: true, user: true } });
  if (!b || b.status !== "pending_payment") return { already: true };
  const key = `ad-${b.id.slice(-5).toLowerCase()}`;
  const date = new Date().toLocaleDateString("en", { day: "numeric", month: "short" });
  const ch = await db.channel.upsert({ where: { linkId_key: { linkId: b.linkId, key } }, update: {}, create: { linkId: b.linkId, key, name: `Boost · ${date}`, prefix: "AD" } });
  await db.boost.update({ where: { id: b.id }, data: { status: "queued", reference, paidAt: new Date(), channelId: ch.id } });
  await deliver(b.user, "boost_paid", b.id, "Your Boost is in the queue 🚀", {
    preheader: "We'll launch it within 24 hours and tell you when it's live.",
    heading: "Boost received",
    blocks: [
      { type: "big", label: `${b.days}-day campaign`, value: fmtMoney(b.total, "NGN") },
      { type: "p", html: "Our team reviews every ad to make sure it follows Instagram and Facebook's rules, then launches it, usually within 24 hours. We'll email you the moment it's live." },
      { type: "p", html: `Every chat from this ad arrives tagged <b>AD-</b>, and you'll see it as <b>Boost · ${date}</b> in your dashboard, so you know exactly what your money brought.` },
    ],
    cta: { label: "Track my Boost", url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/dashboard/promote` },
  }).catch(() => {});
  return { ok: true };
}

export async function boostResults(channelId: string | null) {
  if (!channelId) return { chats: 0, sales: 0, revenue: 0 };
  const [chats, sales] = await Promise.all([
    db.handoff.count({ where: { channelId, isBot: false } }),
    db.sale.aggregate({ where: { channelId }, _count: true, _sum: { amount: true } }),
  ]);
  return { chats, sales: sales._count, revenue: sales._sum.amount ?? 0 };
}
