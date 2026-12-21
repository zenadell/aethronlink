import "server-only";
import { db } from "./db";
import { access } from "./plans";

export function maskPhone(pretty: string) {
  // "+234 803 123 4567" -> "+234 803 ••• 4567"
  const parts = pretty.split(" ");
  if (parts.length < 3) return pretty;
  return parts.map((p, i) => (i > 1 && i < parts.length - 1 ? "•".repeat(p.length) : p)).join(" ");
}

export function duration(from: Date) {
  const days = Math.floor((Date.now() - from.getTime()) / 864e5);
  if (days < 1) return "today";
  if (days < 31) return `${days} day${days === 1 ? "" : "s"}`;
  const months = Math.floor(days / 30.4);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"}`;
  const y = Math.floor(months / 12);
  return `${y} year${y === 1 ? "" : "s"}`;
}

export async function getTrustPage(slug: string) {
  const link = await db.link.findUnique({ where: { slug: slug.toLowerCase() }, include: { user: { select: { role: true, createdAt: true, plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, tier: true, currency: true, verifiedAt: true, verifiedHow: true, liquidGrant: true } } } });
  if (!link || link.status !== "active" || !access(link.user).linksLive) return null;
  const since90 = new Date(Date.now() - 90 * 864e5), since30 = new Date(Date.now() - 30 * 864e5);
  const [sales90, chats30, img, photos] = await Promise.all([
    db.sale.count({ where: { linkId: link.id, createdAt: { gte: since90 } } }),
    db.handoff.count({ where: { linkId: link.id, isBot: false, occurredAt: { gte: since30 } } }),
    db.link.count({ where: { id: link.id, previewImage: { not: null } } }),
    db.linkPhoto.findMany({ where: { linkId: link.id }, select: { id: true, kind: true, name: true, price: true, bigPrice: true, place: true, story: true, took: true, _count: { select: { album: true } } }, orderBy: { position: "asc" } }),
  ]);
  return { link, sales90, chats30, hasImage: img > 0, logo: photos.find((p) => p.kind === "logo")?.id ?? null, banner: photos.find((p) => p.kind === "banner")?.id ?? null, bannerVideo: photos.find((p) => p.kind === "bannervideo")?.id ?? null, photos: photos.filter((p) => p.kind === "photo").map((p) => p.id), items: photos.filter((p) => p.kind === "photo").map(({ id, name, price, bigPrice, place, story, took, _count }) => ({ id, name, price: price ?? bigPrice, place, story, took, album: _count.album > 0 || !!story })) };
}
