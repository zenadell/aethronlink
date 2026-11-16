import "server-only";
import { db } from "./db";

export type ChannelRow = { id: string | null; linkId: string; name: string; prefix: string; slug: string; key: string; handoffs: number; sales: number; revenue: number };

export async function getOverview(userId: string, days = 30) {
  const since = new Date(Date.now() - days * 864e5);
  since.setHours(0, 0, 0, 0);
  const links = await db.link.findMany({ where: { userId }, include: { channels: true }, orderBy: { createdAt: "asc" } });
  const linkIds = links.map((l) => l.id);
  const [handoffs, sales] = await Promise.all([
    db.handoff.findMany({ where: { linkId: { in: linkIds }, occurredAt: { gte: since }, isBot: false }, select: { linkId: true, channelId: true, occurredAt: true } }),
    db.sale.findMany({ where: { linkId: { in: linkIds }, createdAt: { gte: since } }, select: { linkId: true, channelId: true, createdAt: true, amount: true } }),
  ]);

  // daily series
  const series = Array.from({ length: days }, (_, i) => {
    const d = new Date(since.getTime() + i * 864e5);
    return { date: d, handoffs: 0, revenue: 0 };
  });
  const idx = (d: Date) => Math.min(days - 1, Math.max(0, Math.floor((d.getTime() - since.getTime()) / 864e5)));
  handoffs.forEach((h) => series[idx(h.occurredAt)].handoffs++);
  sales.forEach((s) => (series[idx(s.createdAt)].revenue += s.amount));

  // per channel (including "Direct" per link)
  const rows = new Map<string, ChannelRow>();
  for (const l of links) {
    rows.set(`${l.id}:direct`, { id: null, linkId: l.id, name: links.length > 1 ? `${l.title} · Direct` : "Direct link", prefix: "D", slug: l.slug, key: "", handoffs: 0, sales: 0, revenue: 0 });
    for (const c of l.channels) rows.set(c.id, { id: c.id, linkId: l.id, name: c.name, prefix: c.prefix, slug: l.slug, key: c.key, handoffs: 0, sales: 0, revenue: 0 });
  }
  const keyOf = (x: { linkId: string; channelId: string | null }) => x.channelId ?? `${x.linkId}:direct`;
  handoffs.forEach((h) => { const r = rows.get(keyOf(h)); if (r) r.handoffs++; });
  sales.forEach((s) => { const r = rows.get(keyOf(s)); if (r) { r.sales++; r.revenue += s.amount; } });
  const channels = [...rows.values()].sort((a, b) => b.revenue - a.revenue || b.handoffs - a.handoffs);

  const totals = {
    handoffs: handoffs.length,
    sales: sales.length,
    revenue: sales.reduce((a, s) => a + s.amount, 0),
  };
  return { links, series, channels, totals, days };
}

export async function getRecentHandoffs(userId: string, take = 12) {
  return db.handoff.findMany({
    where: { link: { userId }, isBot: false },
    orderBy: { occurredAt: "desc" },
    take,
    include: { channel: true, sale: true, link: { select: { slug: true, title: true } } },
  });
}
