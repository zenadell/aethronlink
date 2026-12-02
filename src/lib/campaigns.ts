import "server-only";
import { db } from "./db";

/** Campaign links (knotfy.com/go/<code>): who they bring, and the offer for the first N sellers. */
export const cleanCode = (v: string) => v.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);

export async function campaignStatus(code: string) {
  const c = await db.campaign.findUnique({ where: { code: cleanCode(code) } });
  if (!c) return null;
  const used = await db.user.count({ where: { campaign: c.code, campaignAt: { not: null } } });
  const ended = !!c.endsAt && c.endsAt.getTime() < Date.now();
  const hasOffer = !!c.tier && c.days > 0;
  const open = c.active && !ended && hasOffer && used < c.cap;
  return { c, used, left: Math.max(0, c.cap - used), open, ended, hasOffer };
}

/**
 * When a seller who came through a campaign link creates their FIRST page (a WhatsApp number that has
 * never had a trial or plan), the offer starts: N days of the plan, free. Their page goes on Google
 * while it lasts; if they don't subscribe afterwards, it leaves Google again.
 */
export async function startCampaignOffer(user: { id: string; campaign: string | null; campaignAt: Date | null }) {
  if (!user.campaign || user.campaignAt) return null;
  const s = await campaignStatus(user.campaign);
  if (!s?.open) return null;
  const until = new Date(Date.now() + s.c.days * 864e5);
  const claimed = await db.user.updateMany({ where: { id: user.id, campaignAt: null }, data: { campaignAt: new Date(), giftTier: s.c.tier, giftEndsAt: until, giftNoticedAt: null, giftWarnedAt: null } });
  if (!claimed.count) return null;
  const plan = s.c.tier === "business" ? "Business" : "Pro";
  const date = until.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Lagos" });
  await db.userNotice.create({ data: { userId: user.id, title: `You can try ${plan} now 🎉`, body: `Your founding offer is on: ${plan}, free, until ${date}. Your page goes on Google while it lasts.`, ctaLabel: "See what's included", ctaHref: `/dashboard/billing?included=${s.c.tier}` } });
  return { plan, until };
}
