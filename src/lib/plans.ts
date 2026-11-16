export type Interval = "weekly" | "monthly" | "annually";

export const PRICES: Record<Interval, { amount: number; label: string; per: string; days: number; note?: string }> = {
  weekly: { amount: 150000, label: "₦1,500", per: "week", days: 7, note: "Good for a single campaign" },
  monthly: { amount: 450000, label: "₦4,500", per: "month", days: 30, note: "Most sellers pick this" },
  annually: { amount: 4500000, label: "₦45,000", per: "year", days: 365, note: "2 months free" },
};

export const TRIAL_DAYS = 7;
export const GRACE_DAYS = 3;
export const RESERVE_DAYS = 90; // a paused link's name stays theirs this long

/** "seller" = Pro features on (paid, trial or grace). "free" = locked. Kept as names for existing code. */
export const LIMITS = {
  free: { links: 1, channels: 2, allInsights: false, weeklyEmail: false, csv: false, trustBranding: true },
  seller: { links: 25, channels: 1000, allInsights: true, weeklyEmail: true, csv: true, trustBranding: false },
} as const;

export type PlanName = keyof typeof LIMITS;
const DAY = 864e5;

type BillingUser = { plan: string; planExpiresAt: Date | null; trialEndsAt?: Date | null; suspendedAt?: Date | null };

export type AccessState = "pro" | "trial" | "grace" | "expired" | "new" | "suspended";
export type Access = { state: AccessState; features: boolean; linksLive: boolean; endsAt: Date | null; daysLeft: number; paid: boolean };

/**
 * The single source of truth for what a user can do right now.
 * - pro: paid time left · trial: inside the 7-day trial · grace: ended < 3 days ago (everything still on)
 * - expired: links paused, features locked · new: hasn't started a trial yet (no link) · suspended: by an admin
 */
export function access(u: BillingUser, now = Date.now()): Access {
  const paidEnd = u.plan === "seller" && u.planExpiresAt ? u.planExpiresAt.getTime() : 0;
  const trialEnd = u.trialEndsAt?.getTime() ?? 0;
  const end = Math.max(paidEnd, trialEnd);
  const endsAt = end ? new Date(end) : null;
  const daysLeft = end ? Math.max(0, Math.ceil((end - now) / DAY)) : 0;
  if (u.suspendedAt) return { state: "suspended", features: false, linksLive: false, endsAt, daysLeft, paid: paidEnd > now };
  if (paidEnd > now) return { state: "pro", features: true, linksLive: true, endsAt, daysLeft, paid: true };
  if (trialEnd > now) return { state: "trial", features: true, linksLive: true, endsAt, daysLeft, paid: false };
  if (end && end + GRACE_DAYS * DAY > now) return { state: "grace", features: true, linksLive: true, endsAt, daysLeft: 0, paid: paidEnd > 0 };
  if (end) return { state: "expired", features: false, linksLive: false, endsAt, daysLeft: 0, paid: false };
  return { state: "new", features: false, linksLive: false, endsAt: null, daysLeft: 0, paid: false };
}

export function effectivePlan(u: BillingUser): PlanName {
  return access(u).features ? "seller" : "free";
}

export function limitsFor(u: BillingUser) {
  return LIMITS[effectivePlan(u)];
}
