"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { ipHash } from "@/lib/buyer-reviews";
import { featureOn } from "@/lib/features";

export type ReviewState = { ok?: boolean; error?: string } | undefined;

/** A buyer leaves a review. Simple rules keep it honest: one per phone/network per seller each month, no links, no self-reviews. */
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
  if (text.length < 10) return { error: "Write a few words about your order (at least 10 letters)." };
  if (/https?:|www\.|\.(com|ng|net|org|io)\b/i.test(text + " " + name)) return { error: "Please don't include links." };
  const link = await db.link.findUnique({ where: { slug }, select: { id: true, slug: true, title: true, userId: true, status: true } });
  if (!link || link.status !== "active") return { error: "This page isn't available." };
  if ((await getUserId()) === link.userId) return { error: "This is your own page, so you can't review it. Send this page's review link to your buyers instead." };
  const h = await headers();
  const ip = ipHash((h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "anon");
  const since = new Date(Date.now() - 30 * 864e5);
  if (await db.buyerReview.findFirst({ where: { ipHash: ip, linkId: link.id, createdAt: { gte: since } } })) return { error: `You've already reviewed ${link.title} this month. Thank you!` };
  if ((await db.buyerReview.count({ where: { ipHash: ip, createdAt: { gte: new Date(Date.now() - 864e5) } } })) >= 5) return { error: "Too many reviews from this phone today. Try again tomorrow." };
  await db.buyerReview.create({ data: { linkId: link.id, name, rating, text, ipHash: ip } });
  const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
  await db.userNotice.create({ data: { userId: link.userId, title: `New review ${stars} from ${name}`, body: `“${text.slice(0, 160)}${text.length > 160 ? "…" : ""}” It's on your page now for buyers to see.`, ctaLabel: "See it on my page", ctaHref: `/p/${link.slug}#reviews` } }).catch(() => null);
  revalidatePath(`/p/${link.slug}`);
  return { ok: true };
}
