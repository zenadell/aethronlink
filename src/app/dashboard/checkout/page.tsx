import { requireUser } from "@/lib/auth";
import { access, isInterval, isTier, price, TIER_INFO, TIERS, highlightsFor } from "@/lib/plans";
import { featureOn } from "@/lib/features";
import { Checkout } from "@/components/checkout";

export const metadata = { title: "Checkout · Knotfy" };

const fmtDate = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ tier?: string; interval?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const tier = isTier(sp.tier) ? sp.tier : "pro";
  const interval = isInterval(sp.interval) ? sp.interval : "monthly";
  const a = access(user);
  // Paid time is added after any time already owned (trial or current plan), never on top of it.
  const startsAt = a.state === "trial" || (a.state === "pro" && a.endsAt) ? a.endsAt : null;
  const postersLive = await featureOn("posters");
  const plans = TIERS.map((t) => ({ tier: t, name: TIER_INFO[t].name, tagline: TIER_INFO[t].tagline, highlights: highlightsFor(t, postersLive), monthly: price(t, "monthly"), yearly: price(t, "annually") }));
  return (
    <Checkout
      plans={plans} initialTier={tier} initialInterval={interval} email={user.email}
      note={!startsAt ? null
        : a.state === "trial" ? `Your paid time starts after your free trial ends on ${fmtDate(startsAt)}, so you lose nothing by paying now.`
        : user.tier !== tier ? `You switch to the new plan right away. The time you pay for is added after your current period ends on ${fmtDate(startsAt)}.`
        : `Added on top of your current period, which ends on ${fmtDate(startsAt)}.`}
    />
  );
}
