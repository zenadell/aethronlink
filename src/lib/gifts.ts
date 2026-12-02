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

/**
 * Daily job: 3 days before a given plan (a gift or a campaign offer) ends, tell the seller what they're
 * about to lose: their page leaves Google and Explore unless they subscribe. Once per gift.
 */
export async function warnEndingGifts() {
  const now = Date.now();
  const due = await db.user.findMany({
    where: { giftTier: { not: null }, giftWarnedAt: null, giftEndsAt: { gt: new Date(now + 1.5 * 864e5), lt: new Date(now + 3.5 * 864e5) }, links: { some: {} }, suspendedAt: null },
    select: { id: true, email: true, giftTier: true, giftEndsAt: true, links: { select: { title: true }, orderBy: { createdAt: "asc" }, take: 1 } },
    take: 300,
  });
  const { sendEmail } = await import("./email");
  const { renderEmail, esc } = await import("./mail/template");
  const { price } = await import("./plans");
  const app = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
  let n = 0;
  for (const u of due) {
    const claimed = await db.user.updateMany({ where: { id: u.id, giftWarnedAt: null }, data: { giftWarnedAt: new Date() } });
    if (!claimed.count) continue;
    const tier = u.giftTier === "business" ? "business" : "pro";
    const plan = tier === "business" ? "Business" : "Pro";
    const biz = u.links[0]?.title ?? "Your business";
    const date = u.giftEndsAt!.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Lagos" });
    await db.userNotice.create({ data: { userId: u.id, title: `In 3 days, ${biz} leaves Google`, body: `Your free ${plan} ends on ${date}. Keep ${plan} to stay on Google and Knotfy Explore.`, ctaLabel: `Keep ${plan}`, ctaHref: `/dashboard/checkout?tier=${tier}&interval=monthly` } });
    await sendEmail({
      to: u.email,
      subject: `In 3 days, ${biz} leaves Google`,
      html: renderEmail({
        preheader: `Your free ${plan} ends on ${date}.`,
        heading: `${biz} leaves Google in 3 days`,
        blocks: [
          { type: "p", html: `Your free ${plan} ends on <b>${esc(date)}</b>. After that, your page stops showing on Google and Knotfy Explore, and buyers searching for <b>${esc(biz)}</b> won't find it there.` },
          { type: "p", html: `Keep ${plan} for <b>${price(tier, "monthly").label} a month</b> and everything stays as it is. One extra sale usually covers it.` },
        ],
        cta: { label: `Keep ${plan}`, url: `${app}/dashboard/checkout?tier=${tier}&interval=monthly` },
      }),
    }).catch(() => null);
    n++;
  }
  return n;
}
