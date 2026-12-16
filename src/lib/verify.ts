import "server-only";
import { db } from "./db";

/**
 * Who can ask for the verified badge. The badge means a real, identified person who has been selling
 * steadily on Knotfy, with buyers who vouch for them and nobody complaining. An admin can also give it
 * directly (Admin → Users), with no form.
 *
 * Sales are logged by the seller, so on their own they prove little; buyer reviews and a clean report
 * record are the outside proof, and the ID check proves who they are.
 */
export const RULES = {
  minDays: 60, // on Knotfy for at least 2 months
  activeMonths: 2, // with sales in at least 2 of the last 3 months
  minSales: 10,
  minReviews: 3, // buyer reviews, average 4★ or more
  minRating: 4,
  reportWindowDays: 180, // no buyer reports in the last 6 months
};

export type Check = { key: string; ok: boolean; label: string; detail: string };

export async function eligibility(userId: string): Promise<{ ok: boolean; checks: Check[] }> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { createdAt: true, emailVerifiedAt: true, suspendedAt: true } });
  if (!user) return { ok: false, checks: [] };
  const links = await db.link.findMany({ where: { userId }, select: { id: true } });
  const ids = links.map((l) => l.id);
  const now = Date.now();
  const months = [0, 1, 2].map((i) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)); });
  const [sales, recent, reviews, reports] = await Promise.all([
    db.sale.count({ where: { linkId: { in: ids } } }),
    db.sale.findMany({ where: { linkId: { in: ids }, createdAt: { gte: months[2] } }, select: { createdAt: true } }),
    db.buyerReview.findMany({ where: { linkId: { in: ids }, status: "live" }, select: { rating: true, ipHash: true } }),
    db.report.count({ where: { linkId: { in: ids }, createdAt: { gte: new Date(now - RULES.reportWindowDays * 864e5) } } }),
  ]);
  const days = Math.floor((now - user.createdAt.getTime()) / 864e5);
  const active = months.filter((m, i) => recent.some((s) => s.createdAt >= m && (i === 0 || s.createdAt < months[i - 1]))).length;
  const voices = new Set(reviews.map((r) => r.ipHash)).size; // for the badge, reviews from one network count once
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
  const checks: Check[] = [
    { key: "age", ok: days >= RULES.minDays, label: "On Knotfy for 2 months", detail: days >= RULES.minDays ? `${days} days` : `${days} of ${RULES.minDays} days` },
    { key: "active", ok: active >= RULES.activeMonths, label: "Selling steadily", detail: `Sales in ${active} of the last 3 months (need ${RULES.activeMonths})` },
    { key: "sales", ok: sales >= RULES.minSales, label: "10 sales logged", detail: `${Math.min(sales, RULES.minSales)} of ${RULES.minSales}` },
    { key: "reviews", ok: voices >= RULES.minReviews && avg >= RULES.minRating, label: "Buyers vouch for you", detail: reviews.length ? `${voices} buyer review${voices === 1 ? "" : "s"}, ${avg.toFixed(1)}★ (need ${RULES.minReviews}, ${RULES.minRating}★+)` : `No buyer reviews yet (need ${RULES.minReviews})` },
    { key: "reports", ok: reports === 0, label: "No buyer complaints", detail: reports ? `${reports} report${reports === 1 ? "" : "s"} in the last 6 months` : "None in the last 6 months" },
    { key: "email", ok: !!user.emailVerifiedAt && !user.suspendedAt, label: "Account in good standing", detail: user.suspendedAt ? "Account suspended" : user.emailVerifiedAt ? "Email confirmed" : "Confirm your email first" },
  ];
  return { ok: checks.every((c) => c.ok), checks };
}
