export type Interval = "weekly" | "monthly" | "annually";

export const PRICES: Record<Interval, { amount: number; label: string; per: string; days: number; note?: string }> = {
  weekly: { amount: 150000, label: "₦1,500", per: "week", days: 7, note: "Good for a single campaign" },
  monthly: { amount: 450000, label: "₦4,500", per: "month", days: 30, note: "Most sellers pick this" },
  annually: { amount: 4500000, label: "₦45,000", per: "year", days: 365, note: "2 months free" },
};

export const LIMITS = {
  free: { links: 1, channels: 2, allInsights: false, weeklyEmail: false, csv: false, trustBranding: true },
  seller: { links: 25, channels: 1000, allInsights: true, weeklyEmail: true, csv: true, trustBranding: false },
} as const;

export type PlanName = keyof typeof LIMITS;
const GRACE_MS = 3 * 864e5; // keep paid features for 3 days if a renewal is late

type BillingUser = { plan: string; planExpiresAt: Date | null };

export function effectivePlan(u: BillingUser): PlanName {
  return u.plan === "seller" && u.planExpiresAt && u.planExpiresAt.getTime() + GRACE_MS > Date.now() ? "seller" : "free";
}

export function limitsFor(u: BillingUser) {
  return LIMITS[effectivePlan(u)];
}
