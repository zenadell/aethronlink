import "server-only";
import * as z from "zod/v4";
import { db } from "./db";
import { askJSON, VOICE } from "./ai";
import { fmtMoney } from "./money";
import { getOverview } from "./stats";

export type CoachMove = { id: string; title: string; body: string; impact: number | null; cta: { label: string; href: string }; tint: "green" | "violet" | "blue" | "orange" | "pink" | "teal" };
export type Coach = { headline: string; moves: CoachMove[]; by: "ai" | "rules"; day: string };

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const BLOCKS = ["midnight", "3am", "6am", "9am", "noon", "3pm", "6pm", "9pm"];
const QUIET_DAYS = 30;
/** Round estimates to the nearest ₦1,000 (in minor units) so they read as estimates, not promises. */
const est = (v: number) => Math.max(0, Math.round(v / 100000) * 100000);

/**
 * Candidate moves are computed from real numbers by rules (so nothing is invented).
 * Claude, when available, only picks the three that matter most and says them better.
 */
async function candidates(userId: string, currency: string) {
  const o = await getOverview(userId, 30);
  const m = (v: number) => fmtMoney(v, currency);
  const out: CoachMove[] = [];
  const perChat = o.totals.handoffs ? o.totals.revenue / o.totals.handoffs : 0;
  const avgOrder = o.totals.sales ? o.totals.revenue / o.totals.sales : 0;
  const main = o.links[0];

  if (o.totals.handoffs >= 15 && o.totals.sales === 0) {
    out.push({ id: "log", tint: "orange", impact: null, title: "Log your sales so we can find your money", body: `${o.totals.handoffs} people chatted you this month, but no sales are logged yet. Paste a payment alert or screenshot after each sale. It takes 5 seconds.`, cta: { label: "Log a sale", href: "/dashboard/sales?log=1" } });
  }

  const ranked = o.channels.filter((c) => c.handoffs >= 8 && c.key !== "page").map((c) => ({ ...c, per: c.revenue / c.handoffs })).sort((a, b) => b.per - a.per);
  if (ranked.length >= 2 && ranked[0].per > 0) {
    const best = ranked[0], worst = ranked[ranked.length - 1];
    const gain = est((best.per - worst.per) * 20);
    out.push({ id: "double", tint: "green", impact: gain, title: `Post more where the money is: ${best.name}`, body: `Each chat from ${best.name} is worth ${m(best.per)}, against ${m(worst.per)} from ${worst.name}. Moving 20 chats a month there is about ${m(gain)} more.`, cta: { label: `Write a post for ${best.name}`, href: `/dashboard/studio?channel=${best.id ?? ""}` } });
    const dead = o.channels.find((c) => c.handoffs >= 15 && c.sales === 0);
    if (dead) out.push({ id: "fix", tint: "pink", impact: est(dead.handoffs * 0.1 * avgOrder), title: `${dead.name} talks, but doesn't buy`, body: `${dead.handoffs} chats and no logged sales. Put the price and delivery info in the post itself, so only ready buyers tap.`, cta: { label: "Rewrite that post", href: `/dashboard/studio?channel=${dead.id ?? ""}` } });
  }

  const weekAgo = new Date(Date.now() - 7 * 864e5);
  const unsold = await db.handoff.count({ where: { link: { userId }, isBot: false, occurredAt: { gte: weekAgo }, sale: null } });
  if (unsold >= 5 && avgOrder > 0) {
    const gain = est(unsold * 0.1 * avgOrder);
    out.push({ id: "followup", tint: "violet", impact: gain, title: `${unsold} chats this week didn't buy yet`, body: `Most buyers just need a nudge. If 1 in 10 of them orders after a friendly follow-up, that's ${m(gain)}.`, cta: { label: "Draft a follow-up", href: "/dashboard/studio?tab=reply&followup=1" } });
  }

  const quiet = await db.customer.findMany({ where: { userId, lastSaleAt: { lt: new Date(Date.now() - QUIET_DAYS * 864e5) } }, select: { spent: true, orders: true } });
  if (quiet.length >= 2) {
    const avg = quiet.reduce((a, c) => a + c.spent / Math.max(1, c.orders), 0) / quiet.length;
    const gain = est(quiet.length * 0.2 * avg);
    out.push({ id: "winback", tint: "teal", impact: gain, title: `${quiet.length} past customers have gone quiet`, body: `People who bought once are the easiest to sell to again. A personal message to each could bring back about ${m(gain)}.`, cta: { label: "Message them", href: "/dashboard/customers?view=quiet" } });
  }

  let peak = { d: 0, b: 0, n: 0 };
  o.heat.forEach((row, d) => row.forEach((n, b) => { if (n > peak.n) peak = { d, b, n }; }));
  if (peak.n >= 5) {
    const share = Math.round((peak.n / Math.max(1, o.totals.handoffs)) * 100);
    out.push({ id: "time", tint: "blue", impact: null, title: `Post on ${DAYS[peak.d]}s around ${BLOCKS[peak.b]}`, body: `That is when most of your buyers message you (${share}% of all chats land in that one window). Have your next post ready for then.`, cta: { label: "Prepare the post", href: "/dashboard/studio" } });
  }

  if (main && !o.links.some((l) => l.backupPhone)) {
    const weekly = est(o.totals.revenue / 4.3);
    out.push({ id: "shield", tint: "orange", impact: null, title: "One WhatsApp ban could stop your sales", body: `You have no backup number. ${weekly ? `That's about ${m(weekly)} a week at risk. ` : ""}Add one and switch every link in one tap if you're ever banned.`, cta: { label: "Add a backup number", href: `/dashboard/links/${main.id}#settings` } });
  }
  if (main && !o.links.some((l) => l.trustEnabled)) {
    out.push({ id: "trust", tint: "green", impact: null, title: "Show new buyers you're real", body: "Buyers from TikTok and ads don't know you yet. A trust page shows your delivery, payment and refund details before they chat.", cta: { label: "Turn on trust page", href: `/dashboard/links/${main.id}#trust` } });
  }

  const headline = o.totals.revenue
    ? `${m(o.totals.revenue)} logged in 30 days from ${o.totals.handoffs} chats. Each chat is worth ${m(perChat)}.`
    : `${o.totals.handoffs} chats in 30 days. Log your sales to see what each one is worth.`;
  return { moves: out.sort((a, b) => (b.impact ?? -1) - (a.impact ?? -1)), headline };
}

const Pick = z.object({
  headline: z.string().describe("One encouraging sentence about the month, using only numbers from the facts"),
  moves: z.array(z.object({ id: z.string(), title: z.string().describe("Max 9 words"), body: z.string().describe("Max 2 short sentences. Keep every number exactly as given.") })).describe("The 3 moves most likely to make this seller more money this week, best first"),
});

export async function getCoach(user: { id: string; currency: string; businessName: string | null; name: string }): Promise<Coach> {
  const day = new Date().toISOString().slice(0, 10);
  const cached = await db.coachNote.findUnique({ where: { userId_day: { userId: user.id, day } } });
  if (cached) return JSON.parse(cached.json) as Coach;

  const { moves, headline } = await candidates(user.id, user.currency);
  let coach: Coach = { headline, moves: moves.slice(0, 3), by: "rules", day };
  if (moves.length) {
    const ai = await askJSON(Pick, `${VOICE}\nYou are a growth coach for ${user.businessName ?? user.name}. You get candidate moves computed from their real data. Pick the 3 that will make the most money soonest, and rewrite them so they feel personal and doable today. Never add facts or numbers.`, JSON.stringify({ headline, moves: moves.map(({ id, title, body }) => ({ id, title, body })) }), { effort: "low", maxTokens: 2000 });
    if (ai) {
      const byId = new Map(moves.map((x) => [x.id, x]));
      const picked = ai.moves.map((p) => { const base = byId.get(p.id); return base ? { ...base, title: p.title, body: p.body } : null; }).filter((x): x is CoachMove => !!x);
      if (picked.length) coach = { headline: ai.headline, moves: picked.slice(0, 3), by: "ai", day };
    }
  }
  await db.coachNote.upsert({ where: { userId_day: { userId: user.id, day } }, update: { json: JSON.stringify(coach) }, create: { userId: user.id, day, json: JSON.stringify(coach) } });
  return coach;
}

/** Call after the seller's data changes in a way that should change today's advice. */
export async function refreshCoach(userId: string) {
  await db.coachNote.deleteMany({ where: { userId, day: new Date().toISOString().slice(0, 10) } });
}
