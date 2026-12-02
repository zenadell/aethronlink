export type Interval = "monthly" | "annually";
export type Tier = "starter" | "pro" | "business";
export const TIERS: Tier[] = ["starter", "pro", "business"];
export const INTERVALS: Interval[] = ["monthly", "annually"];

const naira = (k: number) => "₦" + (k / 100).toLocaleString("en");

/** Monthly prices in kobo. Yearly = 10 months (2 months free). */
const MONTHLY: Record<Tier, number> = { starter: 300000, pro: 550000, business: 1000000 }; // if these change, update PRICE_NGN in referrals.ts
export const DAYS: Record<Interval, number> = { monthly: 30, annually: 365 };

export function price(tier: Tier, interval: Interval) {
  const amount = interval === "monthly" ? MONTHLY[tier] : MONTHLY[tier] * 10;
  return { amount, label: naira(amount), per: interval === "monthly" ? "month" : "year", days: DAYS[interval] };
}
/** Normalised monthly revenue for MRR. */
export const monthlyValue = (tier: Tier, interval: Interval) => (interval === "monthly" ? MONTHLY[tier] : Math.round((MONTHLY[tier] * 10) / 12));

export const TIER_INFO: Record<Tier, { name: string; tagline: string; highlights: string[] }> = {
  starter: { name: "Starter", tagline: "One business, done properly.", highlights: ["1 link, up to 5 channels", "2 social links on your profile", "Picture previews on WhatsApp", "Ban switch + backup number", "Trust page", "Customer book", "30 AI actions a month", "10 poster credits a month (Signature designs)"] },
  pro: { name: "Pro", tagline: "For people who sell every day.", highlights: ["Up to 5 links, unlimited channels", "600 AI actions a month", "20 poster credits a month + AI redesign", "Page design: 11 themes, fonts, announcement bar", "Listed in Knotfy Explore + Google", "Monday money report", "Profile page with photos and up to 5 socials", "CSV export"] },
  business: { name: "Business", tagline: "For brands and busy teams.", highlights: ["Up to 25 links", "Every social on your profile", "1,500 AI actions a month", "40 poster credits a month + AI redesign", "Remove Knotfy branding from your page", "Featured placement in Explore", "Your products on Google + Google Shopping", "Lower Boost fee (10%)", "Everything in Pro", "Priority support"] },
};

/** Plan highlights, with poster credits marked "coming soon" while the poster maker is switched off in admin. */
export function highlightsFor(t: Tier, postersLive: boolean) {
  return TIER_INFO[t].highlights.map((h) => (!postersLive && /poster credits/.test(h) ? `${h} (coming soon)` : h));
}

export const TRIAL_DAYS = 7;
/** Poster credits during the free trial (1 credit = one design or one change). */
export const TRIAL_POSTERS = 3;
export const GRACE_DAYS = 3;
export const RESERVE_DAYS = 90;

export type Limits = { links: number; channels: number; socials: number; ai: number; posters: number; explore: boolean; featured: boolean; allInsights: boolean; weeklyEmail: boolean; csv: boolean; trustBranding: boolean; boostFee: number };
export const LIMITS: Record<Tier | "none", Limits> = {
  none: { links: 1, channels: 2, socials: 2, ai: 0, posters: 0, explore: false, featured: false, allInsights: false, weeklyEmail: false, csv: false, trustBranding: true, boostFee: 0.15 },
  starter: { links: 1, channels: 5, socials: 2, ai: 30, posters: 10, explore: false, featured: false, allInsights: true, weeklyEmail: false, csv: false, trustBranding: true, boostFee: 0.15 },
  pro: { links: 5, channels: 1000, socials: 5, ai: 600, posters: 20, explore: true, featured: false, allInsights: true, weeklyEmail: true, csv: true, trustBranding: false, boostFee: 0.15 },
  business: { links: 25, channels: 1000, socials: 10, ai: 1500, posters: 40, explore: true, featured: true, allInsights: true, weeklyEmail: true, csv: true, trustBranding: false, boostFee: 0.1 },
};

const DAY = 864e5;
export type BillingUser = { plan: string; planExpiresAt: Date | null; trialEndsAt?: Date | null; suspendedAt?: Date | null; tier?: string | null; giftTier?: string | null; giftEndsAt?: Date | null };

export type AccessState = "pro" | "trial" | "grace" | "expired" | "new" | "suspended";
export type Access = { state: AccessState; features: boolean; linksLive: boolean; endsAt: Date | null; daysLeft: number; paid: boolean; tier: Tier | null };

const asTier = (t?: string | null): Tier => (t === "starter" || t === "business" ? t : "pro");

/**
 * The single source of truth for what a user can do right now.
 * - pro: paid time left (any tier) · trial: 7-day trial with Pro features · grace: ended < 3 days ago
 * - expired: links paused · new: no trial yet (no link) · suspended: by an admin
 */
export function access(u: BillingUser, now = Date.now()): Access {
  const paidEnd = u.plan === "seller" && u.planExpiresAt ? u.planExpiresAt.getTime() : 0;
  const trialEnd = u.trialEndsAt?.getTime() ?? 0;
  const end = Math.max(paidEnd, trialEnd);
  const endsAt = end ? new Date(end) : null;
  const daysLeft = end ? Math.max(0, Math.ceil((end - now) / DAY)) : 0;
  const paidTier = asTier(u.tier);
  if (u.suspendedAt) return { state: "suspended", features: false, linksLive: false, endsAt, daysLeft, paid: paidEnd > now, tier: null };
  // A plan given from Admin for a while: the higher of it and any paid plan, until it ends.
  const giftEnd = u.giftEndsAt?.getTime() ?? 0;
  if (giftEnd > now && isTier(u.giftTier)) {
    const rank = { starter: 1, pro: 2, business: 3 } as const;
    const tier = paidEnd > now && rank[paidTier] > rank[u.giftTier] ? paidTier : u.giftTier;
    const until = Math.max(giftEnd, end);
    return { state: "pro", features: true, linksLive: true, endsAt: new Date(until), daysLeft: Math.max(0, Math.ceil((until - now) / DAY)), paid: paidEnd > now, tier };
  }
  if (paidEnd > now) return { state: "pro", features: true, linksLive: true, endsAt, daysLeft, paid: true, tier: paidTier };
  if (trialEnd > now) return { state: "trial", features: true, linksLive: true, endsAt, daysLeft, paid: false, tier: "pro" };
  if (end && end + GRACE_DAYS * DAY > now) return { state: "grace", features: true, linksLive: true, endsAt, daysLeft: 0, paid: paidEnd > 0, tier: paidEnd ? paidTier : "pro" };
  if (end) return { state: "expired", features: false, linksLive: false, endsAt, daysLeft: 0, paid: false, tier: null };
  return { state: "new", features: false, linksLive: false, endsAt: null, daysLeft: 0, paid: false, tier: null };
}

/** On Google: paid (or admin-given) Pro and Business only. Starter and free trials stay out of search. */
export function googleListed(u: BillingUser) {
  const a = access(u);
  return a.linksLive && a.state !== "trial" && (a.tier === "pro" || a.tier === "business");
}

/** Business extra: each named product gets its own Google page and goes in the Google Shopping feed. */
export function googleProducts(u: BillingUser) {
  return googleListed(u) && access(u).tier === "business";
}

export function limitsFor(u: BillingUser): Limits {
  return LIMITS[access(u).tier ?? "none"];
}

/** Kept for older call sites: "seller" = any paid features on. */
export function effectivePlan(u: BillingUser) {
  return access(u).features ? "seller" : "free";
}

export const isTier = (v: unknown): v is Tier => v === "starter" || v === "pro" || v === "business";
export const isInterval = (v: unknown): v is Interval => v === "monthly" || v === "annually";
export const tierName = (t?: string | null) => TIER_INFO[asTier(t)].name;

/** Pro and Business (and the free trial, which has Pro features): the AI redesign of library posters. Starter gets Signature posters. */
export function hasProPosters(u: BillingUser) {
  const a = access(u);
  return a.features && (a.tier === "pro" || a.tier === "business");
}
