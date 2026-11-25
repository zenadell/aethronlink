import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";

/**
 * Refer & earn. A seller shares knotfy.com/r/<code>. When someone signs up through it and later
 * pays for their first plan, the referrer earns a fixed reward per plan (₦500 Starter, ₦600 Pro,
 * ₦1,100 Business); in other currencies, the same share of the price they paid. It's held 14 days (refunds, chargebacks), then they can ask for it to be paid out.
 * Only real payments count: sign-ups and free trials earn nothing.
 */
/** Reward per plan in naira (kobo). Other currencies get the same share of one month's price. */
export const REWARD_NGN = { starter: 50000, pro: 60000, business: 110000 } as const;
const PRICE_NGN = { starter: 300000, pro: 550000, business: 1000000 } as const; // keep in step with MONTHLY in plans.ts
export const rewardLabel = { starter: "₦500", pro: "₦600", business: "₦1,100" } as const;
export const HOLD_DAYS = 14;
export const REF_COOKIE = "kn_ref";
/** Smallest payout, in minor units, per currency (bank transfers cost money). */
const MIN_PAYOUT: Record<string, number> = { NGN: 200000, GHS: 5000, KES: 50000, ZAR: 10000, USD: 1000 };
export const minPayout = (currency: string) => MIN_PAYOUT[currency] ?? 1000;

export function money(minor: number, currency: string) {
  try { return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100); }
  catch { return `${currency} ${(minor / 100).toLocaleString("en")}`; }
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i
/** The seller's referral code, made the first time they open Refer & earn. */
export async function ensureRefCode(userId: string, name: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { refCode: true } });
  if (u?.refCode) return u.refCode;
  const stem = name.toLowerCase().replace(/[^a-z]/g, "").slice(0, 6) || "knotfy";
  for (let i = 0; i < 6; i++) {
    const tail = Array.from(randomBytes(3), (b) => ALPHABET[b % ALPHABET.length]).join("");
    const code = `${stem}${tail}`;
    if (await db.user.findFirst({ where: { refCode: code }, select: { id: true } })) continue; // taken: try another
    await db.user.update({ where: { id: userId }, data: { refCode: code } });
    return code;
  }
  throw new Error("Couldn't make a referral code");
}

/** At sign-up: who sent them, from the kn_ref cookie set by /r/<code>. Never the person themselves. */
export async function referrerFromCookie(email: string) {
  const code = (await cookies()).get(REF_COOKIE)?.value?.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!code) return {};
  const ref = await db.user.findFirst({ where: { refCode: code }, select: { id: true, email: true, suspendedAt: true } });
  if (!ref || ref.suspendedAt || ref.email.toLowerCase() === email.toLowerCase()) return {};
  return { referredById: ref.id };
}

/**
 * Called after a plan payment is recorded. Only the referred seller's first plan payment earns,
 * and only once (one reward per referred seller, enforced by the database).
 */
export async function rewardReferral(p: { userId: string; reference: string; amount: number; currency: string; interval: string; tier: string }) {
  const u = await db.user.findUnique({ where: { id: p.userId }, select: { referredById: true, _count: { select: { payments: true } } } });
  if (!u?.referredById || u._count.payments !== 1) return;
  const tier = (p.tier in REWARD_NGN ? p.tier : "pro") as keyof typeof REWARD_NGN;
  const month = p.interval === "annually" ? p.amount / 10 : p.amount; // a year costs 10 months
  const amount = p.currency === "NGN" ? REWARD_NGN[tier] : Math.round((month * REWARD_NGN[tier]) / PRICE_NGN[tier] / 100) * 100; // whole units
  if (amount <= 0) return;
  await db.referralReward.create({
    data: { referrerId: u.referredById, referredId: p.userId, paymentRef: p.reference, amount, currency: p.currency, availableAt: new Date(Date.now() + HOLD_DAYS * 864e5) },
  }).catch(() => { /* already rewarded */ });
}

/** Rewards whose hold has passed become available to request. */
export async function releaseHeld(referrerId?: string) {
  await db.referralReward.updateMany({ where: { status: "pending", availableAt: { lte: new Date() }, ...(referrerId ? { referrerId } : {}) }, data: { status: "available" } });
}

export type RefSummary = {
  code: string; signups: number; subscribed: number;
  totals: { currency: string; pending: number; available: number; requested: number; paid: number }[];
  recent: { name: string; joined: string; status: "signed up" | "subscribed"; reward: string | null; rewardStatus: string | null }[];
  payout: { bank: string; account: string; name: string; note: string };
  requests: { id: string; amount: string; status: string; at: string }[];
};

export async function referralSummary(user: { id: string; name: string; payoutDetails: string }): Promise<RefSummary> {
  const code = await ensureRefCode(user.id, user.name);
  await releaseHeld(user.id);
  const [people, rewards, requests] = await Promise.all([
    db.user.findMany({ where: { referredById: user.id }, select: { id: true, name: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 200 }),
    db.referralReward.findMany({ where: { referrerId: user.id } }),
    db.referralPayout.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const byUser = new Map(rewards.map((r) => [r.referredId, r]));
  const totals = new Map<string, { currency: string; pending: number; available: number; requested: number; paid: number }>();
  for (const r of rewards) {
    if (r.status === "void") continue;
    const t = totals.get(r.currency) ?? { currency: r.currency, pending: 0, available: 0, requested: 0, paid: 0 };
    t[r.status as "pending" | "available" | "requested" | "paid"] += r.amount;
    totals.set(r.currency, t);
  }
  let payout = { bank: "", account: "", name: "", note: "" };
  try { payout = { ...payout, ...JSON.parse(user.payoutDetails || "{}") }; } catch {}
  return {
    code, signups: people.length, subscribed: rewards.filter((r) => r.status !== "void").length,
    totals: [...totals.values()],
    recent: people.slice(0, 30).map((p) => {
      const r = byUser.get(p.id);
      return { name: p.name.split(" ")[0] || "Someone", joined: p.createdAt.toISOString(), status: r && r.status !== "void" ? "subscribed" : "signed up", reward: r && r.status !== "void" ? money(r.amount, r.currency) : null, rewardStatus: r?.status ?? null };
    }),
    payout,
    requests: requests.map((q) => ({ id: q.id, amount: money(q.amount, q.currency), status: q.status, at: q.createdAt.toISOString() })),
  };
}
