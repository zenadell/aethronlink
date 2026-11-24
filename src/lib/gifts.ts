import "server-only";
import { db } from "./db";

/**
 * A plan given from Admin has run out: tell the seller once (an in-app notice and an email). Their
 * account already works exactly as before; nothing is changed here except recording the notice.
 * Called when they open the dashboard and by the daily job (for sellers who don't come back soon).
 */
export async function noticeEndedGift(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, emailTips: true, giftTier: true, giftEndsAt: true, giftNoticedAt: true } });
  if (!u?.giftTier || !u.giftEndsAt || u.giftEndsAt.getTime() > Date.now() || u.giftNoticedAt) return false;
  // Claim it first, so two visits at once can't send it twice.
  const claimed = await db.user.updateMany({ where: { id: u.id, giftNoticedAt: null }, data: { giftNoticedAt: new Date() } });
  if (!claimed.count) return false;
  const plan = u.giftTier === "business" ? "Business" : "Pro";
  await db.userNotice.create({ data: { userId: u.id, title: `Your ${plan} preview has ended`, body: `We hope you enjoyed it! Your account is back to how it was, and nothing was charged. You can keep ${plan} any time.`, ctaLabel: `Keep ${plan}`, ctaHref: "/dashboard/billing" } });
  const { sendGiftEnded } = await import("./mail/messages");
  await sendGiftEnded(u, { tier: u.giftTier }).catch(() => null);
  return true;
}

/** Daily job: notices for every given plan that ended since the last run. */
export async function noticeEndedGifts() {
  const ended = await db.user.findMany({ where: { giftTier: { not: null }, giftEndsAt: { lt: new Date() }, giftNoticedAt: null }, select: { id: true }, take: 500 });
  let n = 0;
  for (const u of ended) if (await noticeEndedGift(u.id)) n++;
  return n;
}
