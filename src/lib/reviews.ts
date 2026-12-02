import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "./db";

export type PublicReview = { id: string; rating: number; quote: string; name: string; business: string; city: string };

/** Approved reviews for the website, newest first, with the average rating. */
export const publicReviews = unstable_cache(async () => {
  const rows = await db.review.findMany({ where: { status: "approved" }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, rating: true, quote: true, name: true, business: true, city: true } });
  const avg = rows.length ? rows.reduce((a, r) => a + r.rating, 0) / rows.length : 0;
  return { reviews: rows as PublicReview[], average: Math.round(avg * 10) / 10, count: rows.length };
}, ["public-reviews"], { revalidate: 600, tags: ["reviews"] });

export const MIN_REVIEWS_TO_SHOW = 1;
