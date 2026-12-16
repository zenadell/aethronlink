"use server";
import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { DEVICE_COOKIE, deviceHash, ipHash, myReview } from "@/lib/buyer-reviews";
import { featureOn } from "@/lib/features";

export type ReviewState = { ok?: boolean; edited?: boolean; error?: string } | undefined;

/** Note why a review was turned away (never what it said), so a "my review didn't show" can be answered. */
const turnedAway = async (slug: string, why: string, error: string): Promise<ReviewState> => {
  await db.sysLog.create({ data: { level: "warn", area: "reviews", message: `Review not posted on /p/${slug}: ${why}` } }).catch(() => null);
  return { error };
};

/** A buyer leaves a review. Simple rules keep it honest: one per phone per seller each month (the same phone can correct it), no links, no self-reviews. */
export async function submitBuyerReview(_: ReviewState, fd: FormData): Promise<ReviewState> {
  if (String(fd.get("website") ?? "")) return { ok: true }; // a form-filling bot
  if (!(await featureOn("buyerReviews"))) {
    const me = await getUserId();
    const admin = !!me && (await db.user.findUnique({ where: { id: me }, select: { role: true } }))?.role === "admin";
    if (!admin) return { error: "Reviews aren't open yet." };
  }
  const slug = String(fd.get("slug") ?? "");
  const rating = Number(fd.get("rating"));
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
  const text = String(fd.get("text") ?? "").trim().slice(0, 600);
  if (!(rating >= 1 && rating <= 5)) return { error: "Tap the stars to choose your rating." };
  if (name.length < 2) return { error: "Type your first name." };
  if (text.length < 10) return turnedAway(slug.slice(0, 60), "too short",  "Write a few words about your order (at least 10 letters).");
  if (/https?:|www\.|\.(com|ng|net|org|io)\b/i.test(`${text} ${name}`.replace(/\bknotfy\.com\b/gi, ""))) return turnedAway(slug.slice(0, 60), "has a link", "Please take out the website or link, then post again.");
  const link = await db.link.findUnique({ where: { slug }, select: { id: true, slug: true, title: true, userId: true, status: true } });
  if (!link || link.status !== "active") return { error: "This page isn't available." };
  if ((await getUserId()) === link.userId) return { error: "This is your own page, so you can't review it. Send this page's review link to your buyers instead." };
  const h = await headers();
  const ip = ipHash((h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "anon");
  const jar = await cookies();
  const known = jar.get(DEVICE_COOKIE)?.value;
  const mine = await myReview(link.id, known);
  if (mine) {
    if (mine.status === "hidden") return turnedAway(link.slug, "earlier review was removed", "Your earlier review was removed by the Knotfy team, so a new one can't be posted yet.");
    if (mine.rating === rating && mine.text === text && mine.name === name) return { ok: true, edited: true };
    await db.buyerReview.update({ where: { id: mine.id }, data: { name, rating, text, editedAt: new Date(), original: mine.original || `${mine.rating}|${mine.text}` } });
    await db.userNotice.create({ data: { userId: link.userId, title: `${name} updated their review`, body: `“${text.slice(0, 160)}${text.length > 160 ? "…" : ""}”`, ctaLabel: "See it on my page", ctaHref: `/p/${link.slug}#reviews` } }).catch(() => null);
    revalidatePath(`/p/${link.slug}`);
    return { ok: true, edited: true };
  }
  // Phone networks put many people behind one address, so the address alone never blocks a buyer; it only stops floods.
  const day = new Date(Date.now() - 864e5), month = new Date(Date.now() - 30 * 864e5);
  const [here, today] = await Promise.all([
    db.buyerReview.count({ where: { ipHash: ip, linkId: link.id, createdAt: { gte: month } } }),
    db.buyerReview.count({ where: { ipHash: ip, createdAt: { gte: day } } }),
  ]);
  if (here >= 8 || today >= 20) return turnedAway(link.slug, "too many from one network", "Too many reviews came from your internet connection. Switch between Wi-Fi and mobile data, or try again tomorrow.");
  const device = known && known.length < 60 ? known : randomUUID();
  jar.set(DEVICE_COOKIE, device, { maxAge: 365 * 864e2, path: "/", sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  await db.buyerReview.create({ data: { linkId: link.id, name, rating, text, ipHash: ip, device: deviceHash(device) } });
  const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
  await db.userNotice.create({ data: { userId: link.userId, title: `New review ${stars} from ${name}`, body: `“${text.slice(0, 160)}${text.length > 160 ? "…" : ""}” It's on your page now for buyers to see.`, ctaLabel: "See it on my page", ctaHref: `/p/${link.slug}#reviews` } }).catch(() => null);
  revalidatePath(`/p/${link.slug}`);
  return { ok: true };
}
