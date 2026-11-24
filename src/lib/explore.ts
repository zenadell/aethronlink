import "server-only";
import { db } from "./db";
import { access, limitsFor } from "./plans";

export type Listing = {
  featured: boolean;
  id: string; slug: string; title: string; bio: string; city: string; category: string;
  previewTitle: string; previewText: string; v: string; sponsored: boolean; chats30: number; months: number;
};

/** Approved, live listings. Sponsored (a live Boost or a Top of Explore spot) first, then the most active sellers. */
export async function getListings(f: { category?: string; city?: string; q?: string; take?: number } = {}) {
  const links = await db.link.findMany({
    where: {
      listing: "approved", status: "active", trustEnabled: true,
      ...(f.category ? { category: f.category } : {}),
      ...(f.city ? { city: { contains: f.city } } : {}),
      ...(f.q ? { OR: [{ title: { contains: f.q } }, { bio: { contains: f.q } }, { city: { contains: f.q } }] } : {}),
    },
    include: {
      user: { select: { plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, createdAt: true, tier: true } },
      boosts: { where: { status: "live" }, select: { id: true }, take: 1 },
      _count: { select: { handoffs: { where: { isBot: false, occurredAt: { gte: new Date(Date.now() - 30 * 864e5) } } } } },
    },
    take: 300,
  });
  const out: Listing[] = links
    .filter((l) => access(l.user).linksLive)
    .map((l) => ({
      id: l.id, slug: l.slug, title: l.title, bio: l.bio, city: l.city, category: l.category,
      previewTitle: l.previewTitle, previewText: l.previewText, v: (l.previewAt ?? l.updatedAt).getTime().toString(36),
      sponsored: l.boosts.length > 0 || (!!l.spotlightUntil && l.spotlightUntil > new Date()), featured: limitsFor(l.user).featured, chats30: l._count.handoffs,
      months: Math.max(0, Math.floor((Date.now() - l.user.createdAt.getTime()) / (30.4 * 864e5))),
    }))
    .sort((a, b) => Number(b.sponsored) - Number(a.sponsored) || Number(b.featured) - Number(a.featured) || b.chats30 - a.chats30);
  return out.slice(0, f.take ?? 120);
}

export async function listingCities() {
  const rows = await db.link.findMany({ where: { listing: "approved", status: "active", city: { not: "" } }, select: { city: true } });
  const counts = new Map<string, number>();
  for (const r of rows) { const c = r.city.split(",").pop()!.trim(); if (c) counts.set(c, (counts.get(c) ?? 0) + 1); }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c).slice(0, 12);
}

/** "Lekki, Lagos" → "lagos" (the city part, for /explore/<category>/<city> pages). */
export const citySlug = (city: string) => (city.split(",").pop() ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Every (category, city) pair with at least one approved seller, for landing pages and the sitemap. */
export async function listingPlaces() {
  const rows = await db.link.findMany({ where: { listing: "approved", status: "active", trustEnabled: true, city: { not: "" } }, select: { city: true, category: true } });
  const cities = new Map<string, { name: string; count: number }>();
  const pairs = new Map<string, { category: string; city: string; name: string; count: number }>();
  for (const r of rows) {
    const name = (r.city.split(",").pop() ?? "").trim();
    const slug = citySlug(r.city);
    if (!slug) continue;
    cities.set(slug, { name, count: (cities.get(slug)?.count ?? 0) + 1 });
    if (r.category && r.category !== "other") {
      const k = `${r.category}/${slug}`;
      pairs.set(k, { category: r.category, city: slug, name, count: (pairs.get(k)?.count ?? 0) + 1 });
    }
  }
  return { cities: [...cities.entries()].map(([slug, v]) => ({ slug, ...v })), pairs: [...pairs.values()] };
}
