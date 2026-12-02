import "server-only";
import { db } from "./db";
import { profileReadiness } from "./google-fast";

/**
 * "Finish your page, then we carry on." When a seller asks for something that needs a complete page
 * (Google, Featured) we remember it as a "waiting" request. Every dashboard page then shows how many
 * steps are left and opens the next one, and the moment the page is complete the request is sent by
 * itself and the seller is told. Nobody has to find the button again.
 */
export type Journey = { kind: "google" | "featured"; goal: string; left: number; total: number; next: { key: string; label: string; href: string } };

const APP = () => (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");

export async function resolveJourney(userId: string): Promise<Journey | null> {
  const [g, f] = await Promise.all([
    db.indexRequest.findFirst({ where: { userId, status: "waiting" }, orderBy: { createdAt: "desc" } }).catch(() => null),
    db.featuredRequest.findFirst({ where: { userId, status: "waiting" }, orderBy: { createdAt: "desc" } }).catch(() => null),
  ]);
  if (!g && !f) return null;
  const linkId = (g ?? f)!.linkId;
  const items = await profileReadiness(linkId);
  const missing = items.filter((i) => !i.done);
  if (!missing.length) {
    const link = await db.link.findUnique({ where: { id: linkId }, select: { title: true, slug: true } });
    const page = link ? `/p/${link.slug}` : "";
    const name = link?.title ?? "Your page";
    if (g && (await db.indexRequest.updateMany({ where: { id: g.id, status: "waiting" }, data: { status: "pending", createdAt: new Date() } })).count) {
      await db.userNotice.create({ data: { userId, title: `Well done! ${name} is on its way to Google`, body: "Your page is complete, so we've sent your request. The Knotfy team sends it to Google, usually within a day, and we'll message you when it's time to search your name.", ctaLabel: "View my page", ctaHref: page } });
    }
    if (f && (await db.featuredRequest.updateMany({ where: { id: f.id, status: "waiting" }, data: { status: "pending", createdAt: new Date() } })).count) {
      await db.userNotice.create({ data: { userId, title: `Well done! ${name} has asked to be featured`, body: "Your page is complete, so your request is with the Knotfy team. We'll message you the moment you're on the knotfy.com home page.", ctaLabel: "View my page", ctaHref: page } });
    }
    if (g || f) {
      const value = JSON.stringify({ title: "Your page is complete!", body: g ? `${name} is in the queue for Google. Well done.` : `${name} has asked to be featured on knotfy.com. Well done.` });
      await db.setting.upsert({ where: { key: `celebrate:${userId}` }, create: { key: `celebrate:${userId}`, value }, update: { value } }).catch(() => null);
    }
    return null;
  }
  const n = missing[0];
  return { kind: g ? "google" : "featured", goal: g ? "Almost on Google" : "Almost featured on knotfy.com", left: missing.length, total: items.length, next: { key: n.key, label: n.label, href: n.href } };
}

/** Remember that the seller wants Google (their page isn't complete yet). Returns where to go first. */
export async function wantGoogle(userId: string): Promise<string | null> {
  const link = await db.link.findFirst({ where: { userId, status: "active" }, orderBy: { createdAt: "asc" }, select: { id: true, slug: true } });
  if (!link) return null;
  const open = await db.indexRequest.findFirst({ where: { linkId: link.id, status: { in: ["waiting", "pending"] } } });
  if (!open) await db.indexRequest.create({ data: { userId, linkId: link.id, url: `${APP()}/p/${link.slug}`, status: "waiting" } });
  return (await profileReadiness(link.id)).find((i) => !i.done)?.href ?? null;
}
