/** Trade mode: for people who sell their work, not products (builders, plumbers, electricians, welders, painters…).
 *  Stored as JSON on Link.trade. Their page shows projects, services and when they're free, and asks for a quote. */
export type Trade = { on: boolean; trade: string; years: number; jobs: number; available: string; services: string[] };
export const NO_TRADE: Trade = { on: false, trade: "", years: 0, jobs: 0, available: "", services: [] };

const txt = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const int = (v: unknown, max: number) => { const x = Math.floor(Number(v)); return Number.isFinite(x) && x > 0 ? Math.min(x, max) : 0; };

export function parseTrade(raw: string | null | undefined): Trade {
  try {
    const j = JSON.parse(raw || "{}");
    return {
      on: !!j.on, trade: txt(j.trade, 40), years: int(j.years, 80), jobs: int(j.jobs, 99999), available: txt(j.available, 40),
      services: (Array.isArray(j.services) ? j.services : []).map((x: unknown) => txt(x, 30)).filter(Boolean).slice(0, 10),
    };
  } catch { return NO_TRADE; }
}

/** From the dashboard form. Services are typed with commas: "New buildings, Roofing, POP ceilings". */
export function tradeFromForm(fd: FormData): string {
  const t = parseTrade(JSON.stringify({
    on: fd.get("tradeOn") === "1", trade: fd.get("tradeName"), years: fd.get("tradeYears"), jobs: fd.get("tradeJobs"),
    available: fd.get("tradeAvailable"), services: String(fd.get("tradeServices") ?? "").split(/[,\n]/),
  }));
  return JSON.stringify(t);
}

/** "Available now" shows green; anything else ("Booked until 20 Jan") shows amber. */
export const isFree = (a: string) => /^(available|free|open)\b/i.test(a.trim());
