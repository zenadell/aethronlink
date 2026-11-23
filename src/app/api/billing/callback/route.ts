import { NextResponse, type NextRequest } from "next/server";
import { activatePayment, parseMeta } from "@/lib/billing";
import { markBoostPaid } from "@/lib/boost";
import { addPack } from "@/lib/posters/credits";
import { activateSpotlight } from "@/lib/spotlight";
import { planForCode, paystackConfigured, verifyTransaction } from "@/lib/paystack";
import { isInterval, isTier } from "@/lib/plans";
import { completeCardTrial } from "@/lib/trial";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Paystack redirects the buyer here after checkout. We verify server-side; we never trust the query string. */
export async function GET(req: NextRequest) {
  // Back to the site the buyer is on (in production that is always the real domain).
  const app = process.env.NODE_ENV === "production" ? process.env.NEXT_PUBLIC_APP_URL! : req.nextUrl.origin;
  const reference = req.nextUrl.searchParams.get("reference") ?? req.nextUrl.searchParams.get("trxref");
  if (!reference || !paystackConfigured()) return NextResponse.redirect(`${app}/dashboard/billing?error=verify`);
  try {
    const t = await verifyTransaction(reference);
    const meta = parseMeta(t.metadata);
    if (meta.kind === "trial_card") {
      const r = await completeCardTrial(reference);
      if (!r.ok) return NextResponse.redirect(`${app}/dashboard/start-trial?error=${encodeURIComponent(r.error)}`);
      const link = await db.link.findFirst({ where: { userId: r.userId }, orderBy: { createdAt: "asc" }, select: { id: true } });
      return NextResponse.redirect(`${app}${link ? `/dashboard/links/${link.id}?created=1&trial=card` : "/dashboard?trial=started"}`);
    }
    if (t.status !== "success") return NextResponse.redirect(`${app}/dashboard/billing?error=unpaid`);
    if (meta.kind === "boost" && meta.boostId) {
      await markBoostPaid(meta.boostId, t.reference);
      return NextResponse.redirect(`${app}/dashboard/promote?boost=paid`);
    }
    if (meta.kind === "spotlight" && meta.pack && meta.userId && meta.linkId) {
      await activateSpotlight({ userId: meta.userId, linkId: meta.linkId, pack: meta.pack, reference: t.reference, paid: t.amount });
      return NextResponse.redirect(`${app}/dashboard/promote?spotlight=paid`);
    }
    if (meta.kind === "poster_pack" && meta.pack && meta.userId) {
      await addPack(meta.userId, meta.pack, t.reference, t.amount);
      return NextResponse.redirect(`${app}/dashboard/studio?tab=poster&credits=paid`);
    }
    const planCodeStr = typeof t.plan === "string" ? t.plan : t.plan?.plan_code;
    const fromPlan = planForCode(planCodeStr);
    const interval = isInterval(meta.interval) ? meta.interval : fromPlan?.interval;
    const tier = isTier(meta.tier) ? meta.tier : fromPlan?.tier ?? "pro";
    if (!meta.userId || !interval) return NextResponse.redirect(`${app}/dashboard/billing?error=verify`);
    await activatePayment({ userId: meta.userId, reference: t.reference, amount: t.amount, currency: t.currency, interval, tier, recurring: meta.mode === "renew", customerCode: t.customer?.customer_code });
    return NextResponse.redirect(`${app}/dashboard/billing?paid=1`);
  } catch (e) {
    console.error("billing callback", e);
    return NextResponse.redirect(`${app}/dashboard/billing?error=verify`);
  }
}
