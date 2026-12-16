import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";

export type BuyerReviewItem = { id: string; name: string; rating: number; text: string; date: string; status: string; edited: boolean };
export type ReviewSummary = { count: number; avg: number; items: BuyerReviewItem[] };

/** Reviews shown on a seller's page (live and reported; reported ones stay up until the team decides). */
export async function sellerReviews(linkId: string, take = 20): Promise<ReviewSummary> {
  const where = { linkId, status: { in: ["live", "reported"] } };
  const [agg, rows] = await Promise.all([
    db.buyerReview.aggregate({ where, _avg: { rating: true }, _count: true }).catch(() => null),
    db.buyerReview.findMany({ where, orderBy: { createdAt: "desc" }, take }).catch(() => []),
  ]);
  return {
    count: agg?._count ?? 0,
    avg: Math.round((agg?._avg.rating ?? 0) * 10) / 10,
    items: rows.map((r) => ({ id: r.id, name: r.name, rating: r.rating, text: r.text, status: r.status, edited: !!r.editedAt, date: r.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) })),
  };
}

/** A buyer can correct their own review for this long, from the phone they wrote it on. */
export const EDIT_DAYS = 30;
export const DEVICE_COOKIE = "kn_rv";
export const deviceHash = (id: string) => createHash("sha256").update(`device|${id}|${process.env.AUTH_SECRET ?? "knotfy"}`).digest("hex").slice(0, 32);

/** The review this phone left on this page in the last 30 days, if any. */
export async function myReview(linkId: string, device: string | undefined) {
  if (!device) return null;
  return db.buyerReview.findFirst({ where: { linkId, device: deviceHash(device), status: { not: "redo" }, createdAt: { gte: new Date(Date.now() - EDIT_DAYS * 864e5) } }, orderBy: { createdAt: "desc" } });
}

/** An anonymous, salted fingerprint of the visitor's network address (never stored in the clear). */
export const ipHash = (ip: string) => createHash("sha256").update(`${ip}|${process.env.AUTH_SECRET ?? "knotfy"}`).digest("hex").slice(0, 32);
