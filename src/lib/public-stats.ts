import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "./db";

/**
 * Real numbers from Knotfy itself, for the website. Each one shows only once it's big enough
 * to mean something; until then the section shows true product facts instead. Refreshed hourly.
 */
export const publicStats = unstable_cache(async () => {
  // Real people only: skip test and demo accounts.
  const realUser = { emailVerifiedAt: { not: null }, NOT: [{ email: { endsWith: "@example.com" } }, { email: { endsWith: ".test" } }] };
  const [sellers, chats, sales] = await Promise.all([
    db.user.count({ where: { ...realUser, links: { some: {} } } }),
    db.handoff.count({ where: { isBot: false, NOT: { ref: { startsWith: "JN-" } }, link: { user: realUser } } }),
    db.sale.aggregate({ where: { currency: "NGN", link: { user: realUser } }, _sum: { amount: true } }),
  ]);
  return { sellers, chats, salesNaira: Math.round((sales._sum.amount ?? 0) / 100) };
}, ["public-stats"], { revalidate: 3600 });

export type Stat = { value: number; prefix?: string; suffix?: string; label: string };

/** Market facts (sourced) behind Knotfy, shown until our own numbers are big enough to lead. */
export const MARKET: Stat[] = [
  { value: 3, suffix: "B+", label: "people use WhatsApp every month" },
  { value: 200, suffix: "M+", label: "businesses use the WhatsApp Business app" },
  { value: 95, suffix: "%", label: "of Nigerians online use WhatsApp" },
];
export const MARKET_SOURCES = "Meta, 2025 and 2023 · DataReportal via Statista, 2024";

export async function homeStats(): Promise<{ stats: Stat[]; live: boolean }> {
  const s = await publicStats().catch(() => ({ sellers: 0, chats: 0, salesNaira: 0 }));
  const real: Stat[] = [];
  if (s.sellers >= 100) real.push({ value: s.sellers, suffix: "+", label: "sellers use Knotfy" });
  if (s.chats >= 1000) real.push({ value: s.chats, suffix: "+", label: "buyer chats tracked to the post that brought them" });
  if (s.salesNaira >= 1_000_000) real.push({ value: Math.floor(s.salesNaira / 1_000_000), prefix: "₦", suffix: "M+", label: "in sales logged by sellers" });
  return { stats: [...real, ...MARKET].slice(0, 3), live: real.length > 0 };
}
