import "server-only";
import * as z from "zod/v4";
import { db } from "../db";
import { access } from "../plans";
import { askJSON, aiOn } from "../ai";
import { overview } from "./stats";

/**
 * Admin assistant. The model never touches the database directly: it picks from a fixed set of
 * read-only lookups (step 1), we run them, then it explains the results (step 2).
 */
const DAY = 864e5;
const n = (kobo: number) => "₦" + Math.round(kobo / 100).toLocaleString("en");
const SRC: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok", whatsapp: "WhatsApp", facebook: "Facebook", x: "X (Twitter)", google: "Google search", knotfy: "Knotfy pages", direct: "Direct / typed in", other: "Other sites", unknown: "Unknown (before tracking)" };

export type Block = { title: string; rows: [string, string][]; link?: (string | null)[] };

const TOOLS = {
  kpis: "Headline numbers for the last N days: MRR, revenue, signups, trials, conversion, chats, sales",
  sources: "Where signups came from (Instagram, TikTok, WhatsApp, Google…) in the last N days",
  locations: "Signup cities and countries in the last N days",
  top_sellers: "Most active sellers by buyer chats in the last N days",
  churn_risk: "Accounts likely to stop paying soon: trials ending within N days with no payment, Pro ending without auto-renew",
  find_users: "Search users by name, email, business or link (needs query)",
  payments: "Payments and Boost purchases in the last N days",
  boosts: "Boost campaigns by status and how many chats they brought",
  inactive: "Users who signed up but never got a buyer chat, or haven't been seen in N days",
} as const;
type Tool = keyof typeof TOOLS;

async function run(tool: Tool, days: number, query: string): Promise<Block> {
  const since = new Date(Date.now() - days * DAY);
  switch (tool) {
    case "kpis": {
      const k = (await overview(days)).kpis;
      return { title: `Key numbers · ${days} days`, rows: [["MRR", n(k.mrr)], ["Revenue (plans + boosts)", n(k.revenue + k.boostRev)], ["Previous period revenue", n(k.revenuePrev)], ["Signups", `${k.signups} (prev ${k.signupsPrev})`], ["Paying Pro", String(k.pro)], ["On trial", String(k.trials)], ["Paused accounts", String(k.paused)], ["Trials ended → paid", `${k.trialConverted} of ${k.trialEnded}`], ["Buyer chats", `${k.chats30} (prev ${k.chatsPrev})`], ["Sales logged by sellers", `${k.sales30} · ${n(k.gmv30)}`]] };
    }
    case "sources": {
      const o = await overview(days);
      return { title: `Signup sources · ${days} days`, rows: o.sources.map((s) => [SRC[s.k] ?? s.k, String(s.n)]) };
    }
    case "locations": {
      const o = await overview(days);
      return { title: `Signup locations · ${days} days`, rows: [...o.cities.slice(0, 12).map((c) => [c.name + (c.country && c.country !== "NG" ? ` (${c.country})` : ""), String(c.n)] as [string, string]), ...o.countries.slice(0, 5).map((c) => [`Country ${c.k}`, String(c.n)] as [string, string])] };
    }
    case "top_sellers": {
      const g = await db.handoff.groupBy({ by: ["linkId"], where: { isBot: false, occurredAt: { gte: since } }, _count: true, orderBy: { _count: { linkId: "desc" } }, take: 10 });
      const links = await db.link.findMany({ where: { id: { in: g.map((x) => x.linkId) } }, select: { id: true, title: true, userId: true } });
      return { title: `Most active sellers · ${days} days`, rows: g.map((x) => [links.find((l) => l.id === x.linkId)?.title ?? "?", `${x._count} chats`]), link: g.map((x) => links.find((l) => l.id === x.linkId)?.userId ?? null) };
    }
    case "churn_risk": {
      const soon = new Date(Date.now() + days * DAY);
      const us = await db.user.findMany({ where: { suspendedAt: null, OR: [{ trialEndsAt: { gte: new Date(), lte: soon } }, { plan: "seller", autoRenew: false, planExpiresAt: { gte: new Date(), lte: soon } }] }, select: { id: true, name: true, businessName: true, plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, _count: { select: { payments: true } } }, take: 40 });
      const rows = us.filter((u) => access(u).state === "trial" ? u._count.payments === 0 : true).map((u) => { const a = access(u); return [u.businessName || u.name, `${a.state} · ends in ${a.daysLeft}d`] as [string, string]; });
      return { title: `Ending within ${days} days`, rows, link: us.map((u) => u.id) };
    }
    case "find_users": {
      const q = query.trim();
      const us = q ? await db.user.findMany({ where: { OR: [{ email: { contains: q.toLowerCase() } }, { name: { contains: q } }, { businessName: { contains: q } }, { links: { some: { slug: { contains: q.toLowerCase() } } } }] }, take: 10, select: { id: true, name: true, email: true, plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true } }) : [];
      return { title: `Users matching “${q}”`, rows: us.map((u) => [`${u.name} · ${u.email}`, access(u).state]), link: us.map((u) => u.id) };
    }
    case "payments": {
      const [p, b] = await Promise.all([
        db.payment.findMany({ where: { paidAt: { gte: since } }, include: { user: { select: { name: true, id: true } } }, orderBy: { paidAt: "desc" }, take: 25 }),
        db.boost.findMany({ where: { paidAt: { gte: since } }, include: { user: { select: { name: true, id: true } } }, orderBy: { paidAt: "desc" }, take: 10 }),
      ]);
      const total = p.reduce((a, x) => a + x.amount, 0) + b.reduce((a, x) => a + x.total, 0);
      return { title: `Payments · ${days} days · ${n(total)} total`, rows: [...p.map((x) => [`${x.user.name} · Pro ${x.interval}`, n(x.amount)] as [string, string]), ...b.map((x) => [`${x.user.name} · Boost`, n(x.total)] as [string, string])], link: [...p.map((x) => x.user.id), ...b.map((x) => x.user.id)] };
    }
    case "boosts": {
      const g = await db.boost.groupBy({ by: ["status"], _count: true, _sum: { total: true } });
      return { title: "Boosts by status", rows: g.map((x) => [x.status, `${x._count} · ${n(x._sum.total ?? 0)}`]) };
    }
    case "inactive": {
      const us = await db.user.findMany({ where: { suspendedAt: null, createdAt: { lte: since }, OR: [{ links: { none: {} } }, { links: { every: { handoffs: { none: { isBot: false } } } } }, { lastSeenAt: { lt: since } }] }, select: { id: true, name: true, email: true, lastSeenAt: true, _count: { select: { links: true } } }, take: 30 });
      return { title: `Inactive (no chats, or not seen in ${days} days)`, rows: us.map((u) => [`${u.name} · ${u.email}`, u._count.links ? `last seen ${u.lastSeenAt?.toLocaleDateString("en", { day: "numeric", month: "short" }) ?? "never"}` : "no link"]), link: us.map((u) => u.id) };
    }
  }
}

const Plan = z.object({
  calls: z.array(z.object({
    tool: z.enum(Object.keys(TOOLS) as [Tool, ...Tool[]]),
    days: z.number().int().describe("Time window in days, 1-365. Use 30 if not stated."),
    query: z.string().describe("Search text for find_users, else ''"),
  })).describe("1 to 3 lookups that answer the question"),
});
const Answer = z.object({
  answer: z.string().describe("Direct answer in 2-5 short sentences, citing the exact numbers from the data. Plain text."),
  actions: z.array(z.string()).describe("Up to 3 concrete next steps for the admin team, or empty"),
});

/** Keyword fallback when AI isn't configured. */
function route(q: string): { tool: Tool; days: number; query: string }[] {
  const s = q.toLowerCase();
  const days = Number(s.match(/(\d+)\s*(day|d)\b/)?.[1]) || (/\bweek\b/.test(s) ? 7 : /\bmonth\b/.test(s) ? 30 : /\byear\b/.test(s) ? 365 : 30);
  if (/source|came from|where.*(sign|come)|instagram|tiktok|channel/.test(s)) return [{ tool: "sources", days, query: "" }];
  if (/city|cities|location|where are|state|country/.test(s)) return [{ tool: "locations", days, query: "" }];
  if (/churn|ending|expir|about to|risk/.test(s)) return [{ tool: "churn_risk", days: Math.min(days, 14), query: "" }];
  if (/top|best|active seller|most chats/.test(s)) return [{ tool: "top_sellers", days, query: "" }];
  if (/pay|revenue|money|paid/.test(s)) return [{ tool: "payments", days, query: "" }];
  if (/boost|ad\b|ads\b|campaign/.test(s)) return [{ tool: "boosts", days, query: "" }];
  if (/inactive|dormant|never|stuck/.test(s)) return [{ tool: "inactive", days, query: "" }];
  const find = s.match(/(?:find|search|who is|user)\s+(.+)/);
  if (find) return [{ tool: "find_users", days, query: find[1] }];
  return [{ tool: "kpis", days, query: "" }];
}

export async function askAssistant(question: string, history: { q: string; a: string }[] = []) {
  const q = question.slice(0, 500);
  const today = new Date().toISOString().slice(0, 10);
  let calls = route(q);
  if (aiOn()) {
    const plan = await askJSON(Plan, `You help the admin team of Knotfy (a SaaS for Nigerian WhatsApp sellers) answer questions about their business. Today is ${today}. Choose lookups from this list:\n${Object.entries(TOOLS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}`,
      `${history.slice(-3).map((h) => `Earlier Q: ${h.q}\nEarlier A: ${h.a}`).join("\n")}\nQuestion: ${q}`, { effort: "low", maxTokens: 800, name: "plan" });
    if (plan?.calls.length) calls = plan.calls.slice(0, 3).map((c) => ({ ...c, days: Math.min(365, Math.max(1, c.days || 30)) }));
  }
  const blocks = await Promise.all(calls.map((c) => run(c.tool, c.days, c.query)));
  let answer = "", actions: string[] = [], by: "ai" | "rules" = "rules";
  if (aiOn()) {
    const a = await askJSON(Answer, `You are a sharp, honest business analyst for Knotfy's admin team. Answer only from the data given. If the data can't answer it, say what's missing. Use ₦ amounts as given. Today is ${today}.`,
      `Question: ${q}\n\nData:\n${blocks.map((b) => `## ${b.title}\n${b.rows.map((r) => `${r[0]}: ${r[1]}`).join("\n") || "(no rows)"}`).join("\n\n")}`, { effort: "low", maxTokens: 1200, name: "answer" });
    if (a) { answer = a.answer; actions = a.actions.slice(0, 3); by = "ai"; }
  }
  if (!answer) answer = blocks.map((b) => `${b.title}: ${b.rows.length ? b.rows.slice(0, 3).map((r) => `${r[0]} ${r[1]}`).join(", ") : "nothing yet"}.`).join(" ");
  return { answer, actions, blocks, by };
}
