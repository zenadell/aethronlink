import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { markBoostPaid } from "@/lib/boost";
import { addPack } from "@/lib/posters/credits";
import { activateSpotlight } from "@/lib/spotlight";
import { activatePayment, parseMeta } from "@/lib/billing";
import { planForCode, validSignature } from "@/lib/paystack";
import { isInterval, isTier } from "@/lib/plans";
import { sendReminder } from "@/lib/reminders";
import { completeCardTrial } from "@/lib/trial";

export const dynamic = "force-dynamic";

type Evt = { event: string; data: Record<string, unknown> & {
  reference?: string; amount?: number; currency?: string; metadata?: unknown;
  customer?: { customer_code?: string; email?: string };
  plan?: { plan_code?: string; interval?: string } | string;
  subscription_code?: string; email_token?: string;
  subscription?: { subscription_code?: string };
} };

async function findUser(meta: Record<string, string>, customer?: { customer_code?: string; email?: string }) {
  if (meta.userId) return db.user.findUnique({ where: { id: meta.userId } });
  if (customer?.customer_code) {
    const u = await db.user.findUnique({ where: { paystackCustomer: customer.customer_code } });
    if (u) return u;
  }
  return customer?.email ? db.user.findUnique({ where: { email: customer.email.toLowerCase() } }) : null;
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-paystack-signature"))) return new NextResponse("Invalid signature", { status: 401 });
  const { event, data } = JSON.parse(raw) as Evt;
  const meta = parseMeta(data.metadata);
  const planCodeStr = typeof data.plan === "string" ? data.plan : data.plan?.plan_code;

  try {
    switch (event) {
      case "charge.success": {
        if (meta.kind === "boost" && meta.boostId && data.reference) { await markBoostPaid(meta.boostId, data.reference); break; }
        if (meta.kind === "spotlight") { if (meta.pack && meta.userId && meta.linkId && data.reference) await activateSpotlight({ userId: meta.userId, linkId: meta.linkId, pack: meta.pack, reference: data.reference, paid: data.amount ?? 0 }); break; }
        if (meta.kind === "poster_pack") { if (meta.pack && meta.userId && data.reference) await addPack(meta.userId, meta.pack, data.reference, data.amount ?? 0); break; }
        // The ₦50 card check that starts a card trial: never counts as a plan payment.
        if (meta.kind === "trial_card") { if (data.reference) await completeCardTrial(data.reference); break; }
        // First payments and every automatic renewal arrive here.
        const user = await findUser(meta, data.customer);
        const fromPlan = planForCode(planCodeStr);
        const interval = isInterval(meta.interval) ? meta.interval : fromPlan?.interval;
        const tier = isTier(meta.tier) ? meta.tier : fromPlan?.tier ?? (user?.tier as "starter" | "pro" | "business" | undefined) ?? "pro";
        if (!user || !interval || !data.reference) break;
        await activatePayment({
          userId: user.id, reference: data.reference, amount: data.amount ?? 0, currency: data.currency ?? "NGN",
          interval, tier, recurring: meta.mode === "renew" || !!planCodeStr, customerCode: data.customer?.customer_code,
        });
        break;
      }
      case "subscription.create": {
        const user = await findUser({}, data.customer);
        if (user && data.subscription_code) {
          await db.user.update({ where: { id: user.id }, data: { paystackSubCode: data.subscription_code, paystackSubToken: data.email_token ?? null, autoRenew: true, paystackCustomer: user.paystackCustomer ?? data.customer?.customer_code ?? null } });
        }
        break;
      }
      case "subscription.not_renew":
      case "subscription.disable": {
        // Access continues until planExpiresAt; we only stop expecting renewals.
        if (data.subscription_code) await db.user.updateMany({ where: { paystackSubCode: data.subscription_code }, data: { autoRenew: false } });
        break;
      }
      case "invoice.payment_failed": {
        // Paystack may retry and send this more than once; the reminder is deduped per billing period.
        const code = data.subscription?.subscription_code ?? data.subscription_code;
        const user = code ? await db.user.findUnique({ where: { paystackSubCode: code } }) : await findUser({}, data.customer);
        if (user) {
          const updated = await db.user.update({ where: { id: user.id }, data: { renewalFailedAt: new Date() } });
          await sendReminder(updated, "renewal_failed");
        }
        break;
      }
    }
  } catch (e) {
    console.error("paystack webhook", event, e);
    return new NextResponse("Error", { status: 500 }); // Paystack retries
  }
  return NextResponse.json({ received: true });
}
