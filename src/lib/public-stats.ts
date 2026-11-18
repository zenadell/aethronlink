import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "./db";

/**
 * Real numbers from Knotfy itself, for the website. Each one shows only once it's big enough
 * to mean something; until then the section shows true product facts instead. Refreshed hourly.
 */
export const publicStats = unstable_cache(async () => {
  const [sellers, chats, sales] = await Promise.all([
    db.user.count({ where: { emailVerifiedAt: { not: null }, links: { some: {} } } }),
    db.handoff.count({ where: { isBot: false } }),
    db.sale.aggregate({ where: { currency: "NGN" }, _sum: { amount: true } }),
  ]);
  return { sellers, chats, salesNaira: Math.round((sales._sum.amount ?? 0) / 100) };
}, ["public-stats"], { revalidate: 3600 });

export type Stat = { value: number; prefix?: string; suffix?: string; label: string };

export async function homeStats(): Promise<Stat[]> {
  const s = await publicStats().catch(() => ({ sellers: 0, chats: 0, salesNaira: 0 }));
  const real: Stat[] = [];
  if (s.sellers >= 100) real.push({ value: s.sellers, suffix: "+", label: "sellers use Knotfy" });
  if (s.chats >= 1000) real.push({ value: s.chats, suffix: "+", label: "buyer chats tracked to the post that brought them" });
  if (s.salesNaira >= 1_000_000) real.push({ value: Math.floor(s.salesNaira / 1_000_000), prefix: "₦", suffix: "M+", label: "in sales logged by sellers" });
  // True product facts fill any gaps.
  const facts: Stat[] = [
    { value: 2, suffix: " min", label: "to claim your link and start tracking" },
    { value: 4, label: "places tracked from day one: Instagram, Status, TikTok, Facebook" },
    { value: 0, prefix: "₦", label: "to start. Seven days of every Pro feature, free" },
  ];
  return [...real, ...facts].slice(0, 3);
}
