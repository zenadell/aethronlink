import { db } from "@/lib/db";

export const BANNER_NUDGE = "Your page has no banner yet";

/** No banner photo or video on their page: a pop-up asking them to add one, with a button straight to it.
 *  At most once every 3 days, and never on top of another unread message. */
export async function bannerNudge(userId: string, linkId: string) {
  const [has, unread, recent] = await Promise.all([
    db.linkPhoto.count({ where: { linkId, kind: "banner" } }),
    db.userNotice.count({ where: { userId, readAt: null } }),
    db.userNotice.count({ where: { userId, title: BANNER_NUDGE, createdAt: { gt: new Date(Date.now() - 3 * 864e5) } } }),
  ]).catch(() => [1, 1, 1]);
  if (has || unread || recent) return;
  await db.userNotice.create({ data: {
    userId, title: BANNER_NUDGE,
    body: "The banner is the big picture or video across the top of your page. It's the first thing a buyer sees when they open your link. Add one now: it takes a minute.",
    ctaLabel: "Add my banner", ctaHref: "/dashboard/profile#banner",
  } }).catch(() => null);
}
