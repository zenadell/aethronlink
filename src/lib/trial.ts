import "server-only";
import { db } from "./db";
import { createSubscription, planCode, refund, verifyTransaction } from "./paystack";
import { parseMeta } from "./billing";
import { isInterval, isTier, TRIAL_DAYS } from "./plans";

/** The card check: ₦50, refunded straight away. Paystack needs one real charge to save a card. */
export const CARD_CHECK_KOBO = 5000;
export const QUICK_TRIAL_DAYS = 3;
const DAY = 864e5;

export type TrialResult = { ok: true; userId: string } | { ok: false; error: string; userId?: string };

/**
 * After the ₦50 card check succeeds: refund it, save the card, and create the subscription
 * so the first real charge happens when the free trial ends. Safe to run twice (callback + webhook).
 */
export async function completeCardTrial(reference: string): Promise<TrialResult> {
  const t = await verifyTransaction(reference);
  const meta = parseMeta(t.metadata);
  if (meta.kind !== "trial_card" || !meta.userId) return { ok: false, error: "That isn't a trial card check." };
  const user = await db.user.findUnique({ where: { id: meta.userId } });
  if (!user) return { ok: false, error: "Account not found." };
  if (user.trialCardRef === reference) return { ok: true, userId: user.id }; // already done
  if (t.status !== "success") return { ok: false, error: "The card check didn't go through. Nothing was charged.", userId: user.id };

  const giveBack = () => refund(reference).catch((e) => console.error("card check refund", reference, e));
  const auth = t.authorization;
  if (!auth?.reusable || !auth.authorization_code) {
    await giveBack();
    return { ok: false, error: "This card can't be used for automatic payments. Try another card, or start the 3-day trial.", userId: user.id };
  }

  // One free trial per card, just like one per WhatsApp number.
  if (auth.signature) {
    const key = `card:${auth.signature}`;
    const claim = await db.trialClaim.findUnique({ where: { phone: key } });
    if (claim && claim.userId !== user.id) {
      await giveBack();
      return { ok: false, error: "This card has already been used for a free trial. Choose a plan to continue.", userId: user.id };
    }
    if (!claim) await db.trialClaim.create({ data: { phone: key, userId: user.id } }).catch(() => {});
  }

  const tier = isTier(meta.tier) ? meta.tier : "pro";
  const interval = isInterval(meta.interval) ? meta.interval : "monthly";
  const plan = planCode(tier, interval);
  if (!plan) { await giveBack(); return { ok: false, error: "Auto-renew isn't available for this plan yet.", userId: user.id }; }

  // A quick (no-card) trial already running becomes the full 7 days; otherwise 7 days from now.
  const now = Date.now();
  const current = user.trialEndsAt && user.trialEndsAt.getTime() > now ? user.trialEndsAt.getTime() : 0;
  const trialEnd = new Date(current ? current + (TRIAL_DAYS - QUICK_TRIAL_DAYS) * DAY : now + TRIAL_DAYS * DAY);

  const sub = await createSubscription({ customer: t.customer.customer_code, plan, authorization: auth.authorization_code, startDate: trialEnd });
  await db.user.update({
    where: { id: user.id },
    data: {
      trialEndsAt: trialEnd, tier, planInterval: interval, autoRenew: true, renewalFailedAt: null,
      paystackCustomer: user.paystackCustomer ?? t.customer.customer_code,
      paystackSubCode: sub.subscription_code, paystackSubToken: sub.email_token,
      cardLast4: auth.last4 ?? null, cardBrand: auth.brand ?? auth.card_type ?? null, trialCardRef: reference,
    },
  });
  await giveBack();
  return { ok: true, userId: user.id };
}
