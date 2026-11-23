import "server-only";
import { db } from "@/lib/db";
import { access, limitsFor, TRIAL_POSTERS } from "@/lib/plans";

/**
 * Poster credits. 1 credit = one poster design or one change request, whichever AI did the work.
 * - Plans include a monthly allowance (resets on the 1st, unused credits don't roll over).
 * - Packs bought with Paystack never expire and are used only after the month's allowance runs out.
 * Every use records the real AI cost in USD, so admin can see margins.
 */

/** Credit packs: price in kobo. Priced at least ~2x the worst case (every run on a paid model). */
export const POSTER_PACKS = [
  { id: "p3", credits: 3, price: 150_000, label: "1 poster + 2 changes" },
  { id: "p10", credits: 10, price: 450_000, label: "Most popular" },
  { id: "p30", credits: 30, price: 1_200_000, label: "Best value" },
] as const;
export type PosterPack = (typeof POSTER_PACKS)[number];
export const packById = (id: unknown) => POSTER_PACKS.find((p) => p.id === id) ?? null;

type BillingUser = Parameters<typeof access>[0] & { id: string };

const monthStart = () => { const d = new Date(); d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0); return d; };

export function monthlyAllowance(u: BillingUser) {
  const a = access(u);
  if (!a.features) return 0;
  return a.state === "trial" ? TRIAL_POSTERS : limitsFor(u).posters;
}

export type CreditBalance = { allowance: number; planLeft: number; packLeft: number; left: number };

export async function creditBalance(u: BillingUser): Promise<CreditBalance> {
  const allowance = monthlyAllowance(u);
  const [planUsed, bought, packUsed] = await Promise.all([
    db.posterCredit.aggregate({ where: { userId: u.id, kind: "use", source: "plan", createdAt: { gte: monthStart() } }, _sum: { amount: true } }),
    db.posterCredit.aggregate({ where: { userId: u.id, kind: { in: ["buy", "grant"] } }, _sum: { amount: true } }),
    db.posterCredit.aggregate({ where: { userId: u.id, kind: "use", source: "pack" }, _sum: { amount: true } }),
  ]);
  const planLeft = Math.max(0, allowance - (planUsed._sum.amount ?? 0));
  const packLeft = Math.max(0, (bought._sum.amount ?? 0) - (packUsed._sum.amount ?? 0));
  return { allowance, planLeft, packLeft, left: planLeft + packLeft };
}

/**
 * Paying customers (active plan or bought credits) may fall back to paid image models when the free
 * ones fail; trial users only ever use the free ones.
 */
export function mayUsePaidModels(u: BillingUser, bal: CreditBalance) {
  return access(u).paid || bal.packLeft > 0;
}

/** Records one used credit (allowance first, then packs). Call only after the work succeeded. */
export async function spendCredit(u: BillingUser, info: { note: string; costUsd?: number; provider?: string }) {
  const bal = await creditBalance(u);
  if (bal.left <= 0) return false;
  await db.posterCredit.create({
    data: { userId: u.id, kind: "use", source: bal.planLeft > 0 ? "plan" : "pack", amount: 1, costUsd: info.costUsd ?? 0, provider: info.provider ?? "none", note: info.note.slice(0, 200) },
  });
  return true;
}

/** Adds a bought pack. Idempotent on the Paystack reference (callback and webhook both call this). */
export async function addPack(userId: string, packId: string, reference: string, paidKobo: number) {
  const pack = packById(packId);
  if (!pack || paidKobo < pack.price) return false; // never credit a short payment
  if (await db.posterCredit.findUnique({ where: { reference }, select: { id: true } })) return true;
  await db.posterCredit.create({ data: { userId, kind: "buy", source: "pack", amount: pack.credits, price: paidKobo, reference, note: pack.id } }).catch(() => null);
  return true;
}

/** Admin: this month's poster economics. */
export async function posterMonthStats() {
  const since = monthStart();
  const [uses, buys, byProvider] = await Promise.all([
    db.posterCredit.aggregate({ where: { kind: { in: ["use", "cost"] }, createdAt: { gte: since } }, _sum: { amount: true, costUsd: true } }),
    db.posterCredit.aggregate({ where: { kind: "buy", createdAt: { gte: since } }, _sum: { amount: true, price: true }, _count: true }),
    db.posterCredit.groupBy({ by: ["provider"], where: { kind: { in: ["use", "cost"] }, createdAt: { gte: since } }, _sum: { amount: true, costUsd: true } }),
  ]);
  return {
    used: uses._sum.amount ?? 0, costUsd: uses._sum.costUsd ?? 0,
    packsSold: buys._count, packCredits: buys._sum.amount ?? 0, packRevenue: buys._sum.price ?? 0,
    byProvider: byProvider.map((p) => ({ provider: p.provider, credits: p._sum.amount ?? 0, costUsd: p._sum.costUsd ?? 0 })),
  };
}
