import "server-only";
import { cache } from "react";
import { db } from "./db";

export type ChannelRow = { id: string | null; linkId: string; name: string; prefix: string; slug: string; key: string; handoffs: number; sales: number; revenue: number; prevRevenue: number };

/** Deduped per request: shared between DashboardLayout and getOverview(). */
export const getUserLinks = cache(async function getUserLinks(userId: string) {
  return db.link.findMany({ where: { userId }, include: { channels: true }, orderBy: { createdAt: "asc" } });
});

/** Deduped per request: shared between Overview and CoachSection so handoffs/sales aren't queried twice. */
export const getOverview = cache(async function getOverview(userId: string, days = 30) {
  const since = new Date(Date.now() - days * 864e5);
  since.setHours(0, 0, 0, 0);
  const prevSince = new Date(since.getTime() - days * 864e5);
  const links = await getUserLinks(userId);
  const linkIds = links.map((l) => l.id);
  const [allHandoffs, allSales] = await Promise.all([
    db.handoff.findMany({ where: { linkId: { in: linkIds }, occurredAt: { gte: prevSince }, isBot: false }, select: { linkId: true, channelId: true, occurredAt: true, inApp: true, device: true } }),
    db.sale.findMany({ where: { linkId: { in: linkIds }, createdAt: { gte: prevSince } }, select: { linkId: true, channelId: true, createdAt: true, amount: true } }),
  ]);
  const handoffs = allHandoffs.filter((h) => h.occurredAt >= since);
  const sales = allSales.filter((s) => s.createdAt >= since);
  const prevH = allHandoffs.length - handoffs.length;
  const prevS = allSales.filter((s) => s.createdAt < since);

  const series = Array.from({ length: days }, (_, i) => ({ date: new Date(since.getTime() + i * 864e5), handoffs: 0, revenue: 0, sales: 0 }));
  const idx = (d: Date) => Math.min(days - 1, Math.max(0, Math.floor((d.getTime() - since.getTime()) / 864e5)));
  handoffs.forEach((h) => series[idx(h.occurredAt)].handoffs++);
  sales.forEach((s) => { const p = series[idx(s.createdAt)]; p.revenue += s.amount; p.sales++; });

  const rows = new Map<string, ChannelRow>();
  for (const l of links) {
    rows.set(`${l.id}:direct`, { id: null, linkId: l.id, name: links.length > 1 ? `${l.title} · Direct` : "Direct link", prefix: "D", slug: l.slug, key: "", handoffs: 0, sales: 0, revenue: 0, prevRevenue: 0 });
    for (const c of l.channels) rows.set(c.id, { id: c.id, linkId: l.id, name: c.name, prefix: c.prefix, slug: l.slug, key: c.key, handoffs: 0, sales: 0, revenue: 0, prevRevenue: 0 });
  }
  const keyOf = (x: { linkId: string; channelId: string | null }) => x.channelId ?? `${x.linkId}:direct`;
  handoffs.forEach((h) => { const r = rows.get(keyOf(h)); if (r) r.handoffs++; });
  sales.forEach((s) => { const r = rows.get(keyOf(s)); if (r) { r.sales++; r.revenue += s.amount; } });
  prevS.forEach((s) => { const r = rows.get(keyOf(s)); if (r) r.prevRevenue += s.amount; });
  const channels = [...rows.values()].sort((a, b) => b.revenue - a.revenue || b.handoffs - a.handoffs);

  // When buyers message: weekday (Mon=0) × 3-hour block. Server local time.
  const heat = Array.from({ length: 7 }, () => Array(8).fill(0) as number[]);
  handoffs.forEach((h) => { const d = h.occurredAt; heat[(d.getDay() + 6) % 7][Math.floor(d.getHours() / 3)]++; });

  // Where the tap happened: which in-app browser, or a normal browser.
  const via = new Map<string, number>();
  handoffs.forEach((h) => { const k = h.inApp ?? (h.device === "desktop" ? "desktop" : "browser"); via.set(k, (via.get(k) ?? 0) + 1); });
  const sources = [...via.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n);

  const totals = { handoffs: handoffs.length, sales: sales.length, revenue: sales.reduce((a, s) => a + s.amount, 0) };
  const prev = { handoffs: prevH, sales: prevS.length, revenue: prevS.reduce((a, s) => a + s.amount, 0) };
  return { links, series, channels, totals, prev, heat, sources, days };
});

export async function getRecentHandoffs(userId: string, take = 12) {
  return db.handoff.findMany({
    where: { link: { userId }, isBot: false },
    orderBy: { occurredAt: "desc" },
    take,
    include: { channel: true, sale: true, link: { select: { slug: true, title: true } } },
  });
}
