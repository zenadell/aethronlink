import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { access, price, TIER_INFO, TIERS, TRIAL_DAYS } from "@/lib/plans";
import { QUICK_TRIAL_DAYS } from "@/lib/trial";
import { StartTrial } from "@/components/start-trial";

export const metadata = { title: "Start your free trial · Knotfy" };

export default async function StartTrialPage({ searchParams }: { searchParams: Promise<{ link?: string; error?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const a = access(user);
  if (a.state === "pro" || user.trialCardRef) redirect("/dashboard");
  if (a.state !== "new" && a.state !== "trial") redirect("/dashboard/billing");
  const link = await db.link.findFirst({ where: { userId: user.id, ...(sp.link ? { id: sp.link } : {}) }, orderBy: { createdAt: "asc" }, select: { id: true, slug: true } });
  if (!link) redirect("/dashboard/links/new?welcome=1");
  const chargeOn = new Date(Date.now() + TRIAL_DAYS * 864e5).toLocaleDateString("en", { day: "numeric", month: "long" });
  const plans = TIERS.map((t) => ({ tier: t, name: TIER_INFO[t].name, monthly: price(t, "monthly").label, yearly: price(t, "annually").label }));
  return (
    <StartTrial
      plans={plans} linkId={link.id} host={`${(process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/^https?:\/\//, "")}/${link.slug}`}
      chargeOn={chargeOn} trialDays={TRIAL_DAYS} quickDays={QUICK_TRIAL_DAYS} onQuickTrial={a.state === "trial"} error={sp.error ?? null}
    />
  );
}
