import "server-only";
import { rewardReferral } from "./referrals";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { DAYS, type Interval, type Tier } from "./plans";
import { sendReceipt } from "./mail/messages";

/**
 * Grants Seller access for one interval. Idempotent per Paystack reference, so the
 * redirect callback and the webhook can both call it safely.
 */
export async function activatePayment(p: {
  userId: string; reference: string; amount: number; currency: string; interval: Interval; tier: Tier; recurring: boolean; customerCode?: string | null;
}) {
  try {
    const out = await db.$transaction(async (tx) => {
      await tx.payment.create({ data: { userId: p.userId, reference: p.reference, amount: p.amount, currency: p.currency, interval: p.interval, tier: p.tier, recurring: p.recurring } });
      const u = await tx.user.findUniqueOrThrow({ where: { id: p.userId } });
      const base = Math.max(Date.now(), u.planExpiresAt?.getTime() ?? 0, u.trialEndsAt?.getTime() ?? 0); // trial days are never lost
      await tx.user.update({
        where: { id: p.userId },
        data: {
          plan: "seller", planInterval: p.interval, tier: p.tier, renewalFailedAt: null,
          planExpiresAt: new Date(base + DAYS[p.interval] * 864e5),
          ...(p.recurring ? { autoRenew: true } : {}),
          ...(p.customerCode && !u.paystackCustomer ? { paystackCustomer: p.customerCode } : {}),
        },
      });
      return { activated: true };
    });
    await rewardReferral(p).catch((e) => console.error("referral reward", e));
    const u = await db.user.findUnique({ where: { id: p.userId } });
    if (u) await sendReceipt(u, { reference: p.reference, amount: p.amount, interval: `${p.tier} · ${p.interval === "annually" ? "yearly" : "monthly"}`, until: u.planExpiresAt, recurring: p.recurring }).catch(() => {});
    return out;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { activated: false, duplicate: true };
    throw e;
  }
}

export function parseMeta(m: unknown): Record<string, string> {
  if (!m) return {};
  if (typeof m === "string") { try { return JSON.parse(m); } catch { return {}; } }
  return m as Record<string, string>;
}
