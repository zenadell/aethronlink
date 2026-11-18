"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { customAlphabet } from "nanoid";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isInterval, isTier, price } from "@/lib/plans";
import { activatePayment } from "@/lib/billing";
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
