import "server-only";
import { db } from "./db";
import { googleListed } from "./plans";

const QUEUE_CAP = 10; // about what Google lets us request by hand in a day

/**
 * Who gets "Put me on Google": sellers on Google (paid or given Pro/Business) who were given a plan by the
 * team or a campaign offer, plus paying Pro/Business sellers when the founder switches that on. Never
 * trials or Starter (their pages aren't on Google). Hidden while 10 requests are waiting.
 */
export async function googleFastEligible(user: Parameters<typeof googleListed>[0] & { id: string; campaignAt?: Date | null }) {
  if (!googleListed(user)) return false;
  const given = !!(user.giftEndsAt && user.giftEndsAt.getTime() > Date.now()) || !!user.campaignAt;
  if (!given) {
    const s = await db.setting.findUnique({ where: { key: "google:fast:paid" } }).catch(() => null);
    if (s?.value !== "on") return false;
  }
  return (await db.indexRequest.count({ where: { status: "pending" } })) < QUEUE_CAP;
}

