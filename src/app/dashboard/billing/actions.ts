"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { customAlphabet } from "nanoid";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isInterval, isTier, price } from "@/lib/plans";
import { activatePayment } from "@/lib/billing";
import { CARD_CHECK_KOBO, QUICK_TRIAL_DAYS } from "@/lib/trial";
import { access } from "@/lib/plans";
import { disableSubscription, initialize, manageLink, mockBilling, paystackConfigured, planCode, type Channel } from "@/lib/paystack";

const refId = customAlphabet("abcdefghijkmnpqrstuvwxyz23456789", 16);

export async function startCheckout(fd: FormData) {
  const user = await requireUser();
  const interval = fd.get("interval");
  const tier = fd.get("tier");
  const recurring = fd.get("mode") !== "once";
  if (!isInterval(interval) || !isTier(tier)) redirect("/dashboard/billing?error=plan");
  const reference = `kn_${refId()}`;
  const meta = { userId: user.id, interval, tier, mode: recurring ? "renew" : "once" };

  if (mockBilling()) redirect(`/dashboard/billing/mock?ref=${reference}&interval=${interval}&tier=${tier}&mode=${meta.mode}`);
  if (!paystackConfigured()) redirect("/dashboard/billing?error=config");

  const plan = recurring ? planCode(tier, interval) : null;
  if (recurring && !plan) redirect("/dashboard/billing?error=config");
  let url: string;
  try {
    const r = await initialize({
      email: user.email, amount: price(tier, interval).amount, reference, plan, metadata: meta,
      callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/billing/callback`,
    });
    url = r.authorization_url;
  } catch (e) {
    console.error(e);
    redirect("/dashboard/billing?error=paystack");
  }
  redirect(url);
}

export type Method = "card" | "transfer" | "ussd" | "bank";
const CHANNELS: Record<Method, Channel[]> = { card: ["card"], transfer: ["bank_transfer"], ussd: ["ussd"], bank: ["bank"] };
export type BeginResult = { accessCode: string; reference: string } | { redirect: string } | { error: string };

/**
 * Our own checkout page calls this, then opens Paystack's secure form as a pop-up on top of it.
 * Auto-renew needs a saved card, so it is card only; a one-off payment can use any method.
 */
export async function beginCheckout(input: { tier: string; interval: string; mode: string; method: string }): Promise<BeginResult> {
  const user = await requireUser();
  const { tier, interval } = input;
  if (!isInterval(interval) || !isTier(tier)) return { error: "Choose a plan to continue." };
  const recurring = input.mode !== "once";
  const method: Method = recurring ? "card" : (["card", "transfer", "ussd", "bank"].includes(input.method) ? input.method as Method : "card");
  const reference = `kn_${refId()}`;
  const meta = { userId: user.id, interval, tier, mode: recurring ? "renew" : "once" };
  if (mockBilling()) return { redirect: `/dashboard/billing/mock?ref=${reference}&interval=${interval}&tier=${tier}&mode=${meta.mode}` };
  if (!paystackConfigured()) return { error: "Payments aren't switched on yet. Please try again shortly." };
  const plan = recurring ? planCode(tier, interval) : null;
  if (recurring && !plan) return { error: "Auto-renew isn't available for this plan yet. Choose \"Pay once\" instead." };
  try {
    const r = await initialize({
      email: user.email, amount: price(tier, interval).amount, reference, plan, metadata: meta, channels: CHANNELS[method],
      callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/billing/callback`,
    });
    return { accessCode: r.access_code, reference: r.reference };
  } catch (e) {
    console.error(e);
    return { error: "Paystack didn't respond. Nothing was charged. Please try again." };
  }
}

/** Start the 7-day trial with a card: a ₦50 check (refunded), then the plan starts automatically when the trial ends. */
export async function beginCardTrial(input: { tier: string; interval: string }): Promise<BeginResult> {
  const user = await requireUser();
  const { tier, interval } = input;
  if (!isInterval(interval) || !isTier(tier)) return { error: "Choose a plan to continue." };
  const a = access(user);
  if (a.state === "pro" || user.trialCardRef) return { redirect: "/dashboard" };
  if (a.state !== "new" && a.state !== "trial") return { redirect: `/dashboard/checkout?tier=${tier}&interval=${interval}` };
  if ((await db.link.count({ where: { userId: user.id } })) === 0) return { redirect: "/dashboard/links/new?welcome=1" };
  if (mockBilling()) {
    // Local only: behave as if a test card was saved.
    await db.user.update({ where: { id: user.id }, data: { trialEndsAt: new Date(Date.now() + 7 * 864e5), tier, planInterval: interval, autoRenew: true, cardLast4: "4081", cardBrand: "visa", trialCardRef: `mock_${refId()}` } });
    revalidatePath("/dashboard", "layout");
    return { redirect: "/dashboard?trial=started" };
  }
  if (!paystackConfigured() || !planCode(tier, interval)) return { error: "Card trials aren't available right now. Start the 3-day trial instead." };
  try {
    const r = await initialize({
      email: user.email, amount: CARD_CHECK_KOBO, reference: `kt_${refId()}`, channels: ["card"],
      metadata: { userId: user.id, tier, interval, kind: "trial_card" },
      callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/billing/callback`,
    });
    return { accessCode: r.access_code, reference: r.reference };
  } catch (e) {
    console.error(e);
    return { error: "Paystack didn't respond. Nothing was charged. Please try again." };
  }
}

/** No card: a short trial, so people who pay by transfer can still try Knotfy. */
export async function startQuickTrial(fd: FormData) {
  const user = await requireUser();
  if (access(user).state !== "new") redirect("/dashboard");
  const linkId = String(fd.get("link") ?? "");
  await db.user.update({ where: { id: user.id }, data: { trialEndsAt: new Date(Date.now() + QUICK_TRIAL_DAYS * 864e5) } });
  revalidatePath("/dashboard", "layout");
  redirect(linkId ? `/dashboard/links/${linkId}?created=1` : "/dashboard");
}

/** Local test checkout only. */
export async function mockPay(fd: FormData) {
  if (!mockBilling()) redirect("/dashboard/billing");
  const user = await requireUser();
  const interval = fd.get("interval");
  const tier = fd.get("tier");
  if (!isInterval(interval) || !isTier(tier)) redirect("/dashboard/billing?error=plan");
  const recurring = fd.get("mode") === "renew";
  await activatePayment({ userId: user.id, reference: String(fd.get("ref")), amount: price(tier, interval).amount, currency: "NGN", interval, tier, recurring, customerCode: `CUS_test_${user.id.slice(-8)}` });
  if (recurring) await db.user.update({ where: { id: user.id }, data: { paystackSubCode: `SUB_test_${user.id.slice(-8)}`, paystackSubToken: "test_token" } });
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/billing?paid=1");
}

export async function cancelRenewal() {
  const user = await requireUser();
  if (user.paystackSubCode && user.paystackSubToken && paystackConfigured()) {
    try { await disableSubscription(user.paystackSubCode, user.paystackSubToken); }
    catch (e) { console.error(e); redirect("/dashboard/billing?error=paystack"); }
  }
  await db.user.update({ where: { id: user.id }, data: { autoRenew: false } });
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/billing?cancelled=1");
}

export async function updateCard() {
  const user = await requireUser();
  if (!user.paystackSubCode || !paystackConfigured()) redirect("/dashboard/billing?error=config");
  let link: string;
  try { link = (await manageLink(user.paystackSubCode)).link; }
  catch (e) { console.error(e); redirect("/dashboard/billing?error=paystack"); }
  redirect(link);
}
