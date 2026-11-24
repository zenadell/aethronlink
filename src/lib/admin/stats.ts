import "server-only";
import { db } from "../db";
import { access, isInterval, isTier, monthlyValue, type Interval } from "../plans";

const DAY = 864e5;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const mrrOf = (u: { tier: string; planInterval: string | null }) => monthlyValue(isTier(u.tier) ? u.tier : "pro", isInterval(u.planInterval) ? u.planInterval : "monthly");

export type Kpis = Awaited<ReturnType<typeof overview>>["kpis"];

/** Everything the admin overview needs, in one pass. Amounts are kobo. */
export async function overview(days = 30) {
  const now = Date.now();
  const since = new Date(now - days * DAY), prevSince = new Date(now - 2 * days * DAY);
  const [users, payments, boosts, links, chats30, chatsPrev, sales30] = await Promise.all([
    db.user.findMany({ select: { id: true, createdAt: true, plan: true, planExpiresAt: true, planInterval: true, tier: true, autoRenew: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, signupSource: true, signupCountry: true, signupRegion: true, signupCity: true, signupLat: true, signupLon: true, _count: { select: { links: true, payments: true } } } }),
    db.payment.findMany({ where: { paidAt: { gte: prevSince } }, select: { amount: true, paidAt: true, userId: true } }),
    db.boost.findMany({ where: { paidAt: { gte: prevSince } }, select: { total: true, paidAt: true, status: true } }),
    db.link.count(),
    db.handoff.count({ where: { isBot: false, occurredAt: { gte: since } } }),
    db.handoff.count({ where: { isBot: false, occurredAt: { gte: prevSince, lt: since } } }),
    db.sale.aggregate({ where: { createdAt: { gte: since } }, _sum: { amount: true }, _count: true }),
  ]);

  const states = users.map((u) => ({ u, a: access(u) }));
  const count = (s: string) => states.filter((x) => x.a.state === s).length;
  const mrr = states.filter((x) => x.a.state === "pro").reduce((a, x) => a + mrrOf(x.u), 0);

  const inRange = (d: Date | null, from: Date, to = new Date(now)) => !!d && d >= from && d < to;
  const signups = users.filter((u) => inRange(u.createdAt, since)).length;
  const signupsPrev = users.filter((u) => inRange(u.createdAt, prevSince, since)).length;
  const revenue = payments.filter((p) => inRange(p.paidAt, since)).reduce((a, p) => a + p.amount, 0);
  const revenuePrev = payments.filter((p) => inRange(p.paidAt, prevSince, since)).reduce((a, p) => a + p.amount, 0);
  const boostRev = boosts.filter((b) => inRange(b.paidAt, since)).reduce((a, b) => a + b.total, 0);

  // Trials that finished in the window: how many paid?
  const ended = users.filter((u) => inRange(u.trialEndsAt, since));
  const converted = ended.filter((u) => u._count.payments > 0).length;

  // Daily series
  const series = Array.from({ length: days }, (_, i) => ({ date: dayKey(new Date(since.getTime() + i * DAY)), signups: 0, revenue: 0, trials: 0 }));
  const idx = new Map(series.map((s, i) => [s.date, i]));
  for (const u of users) { const i = idx.get(dayKey(u.createdAt)); if (i !== undefined) series[i].signups++; }
  for (const p of payments) { const i = idx.get(dayKey(p.paidAt)); if (i !== undefined) series[i].revenue += p.amount; }
  for (const b of boosts) { if (!b.paidAt) continue; const i = idx.get(dayKey(b.paidAt)); if (i !== undefined) series[i].revenue += b.total; }

  // Funnel for this window's signups
  const cohort = users.filter((u) => inRange(u.createdAt, since)).map((u) => u.id);
  const [withChat, withSale] = cohort.length
    ? await Promise.all([
        db.user.count({ where: { id: { in: cohort }, links: { some: { handoffs: { some: { isBot: false } } } } } }),
        db.user.count({ where: { id: { in: cohort }, links: { some: { sales: { some: {} } } } } }),
      ])
    : [0, 0];
  const cohortSet = new Set(cohort);
  const funnel = [
    { label: "Signed up", n: cohort.length },
    { label: "Created a link", n: users.filter((u) => cohortSet.has(u.id) && u._count.links > 0).length },
    { label: "Got a chat", n: withChat },
    { label: "Logged a sale", n: withSale },
    { label: "Paid", n: users.filter((u) => cohortSet.has(u.id) && u._count.payments > 0).length },
  ];

  return {
    kpis: {
      mrr, pro: count("pro"), trials: count("trial"), grace: count("grace"), paused: count("expired"), suspended: count("suspended"), totalUsers: users.length,
      signups, signupsPrev, revenue, revenuePrev, boostRev, links, chats30, chatsPrev, sales30: sales30._count, gmv30: sales30._sum.amount ?? 0,
      trialEnded: ended.length, trialConverted: converted,
    },
    series, funnel,
    ...geoAndSources(users.filter((u) => inRange(u.createdAt, since))),
    allTime: geoAndSources(users),
  };
}

type GeoUser = { signupSource: string | null; signupCountry: string | null; signupRegion: string | null; signupCity: string | null; signupLat: number | null; signupLon: number | null };

export function geoAndSources(users: GeoUser[]) {
  const src = new Map<string, number>(), city = new Map<string, { n: number; lat: number | null; lon: number | null; country: string | null }>(), country = new Map<string, number>();
  for (const u of users) {
    const s = u.signupSource ?? "unknown";
    src.set(s, (src.get(s) ?? 0) + 1);
    if (u.signupCountry) country.set(u.signupCountry, (country.get(u.signupCountry) ?? 0) + 1);
    if (u.signupCity) {
      const k = u.signupCity;
      const c = city.get(k) ?? { n: 0, lat: u.signupLat, lon: u.signupLon, country: u.signupCountry };
      c.n++; city.set(k, c);
    }
  }
  return {
    sources: [...src.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n),
    cities: [...city.entries()].map(([name, c]) => ({ name, ...c })).sort((a, b) => b.n - a.n),
    countries: [...country.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n),
  };
}

/** A user's commercial snapshot for tables. */
export async function userRows(where: Parameters<typeof db.user.findMany>[0] extends infer A ? A extends { where?: infer W } ? W : never : never, take = 50, skip = 0) {
  const since = new Date(Date.now() - 30 * DAY);
  const rows = await db.user.findMany({
    where, take, skip, orderBy: { createdAt: "desc" },
    select: {
      id: true, name: true, email: true, businessName: true, createdAt: true, lastSeenAt: true, plan: true, planExpiresAt: true, planInterval: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, role: true,
      signupSource: true, signupCity: true, signupCountry: true, avatarUrl: true,
      _count: { select: { links: true } },
      payments: { select: { amount: true } },
      links: { select: { _count: { select: { handoffs: { where: { isBot: false, occurredAt: { gte: since } } } } } } },
    },
  });
  return rows.map((r) => ({
    ...r, access: access(r),
    paid: r.payments.reduce((a, p) => a + p.amount, 0),
    chats30: r.links.reduce((a, l) => a + l._count.handoffs, 0),
  }));
}

export const intervalLabel = (i: string | null) => (i ? ({ weekly: "Weekly", monthly: "Monthly", annually: "Yearly" } as Record<Interval, string>)[i as Interval] ?? i : "-");
