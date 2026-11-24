import "server-only";
import * as z from "zod/v4";
import { db } from "../db";
import { askJSON, aiOn, aiQuota } from "../ai";
import { access, tierName } from "../plans";
import { fmtMoney } from "../money";
import { getOverview } from "../stats";
import { creditBalance } from "../posters/credits";
import { CHANNEL_PRESETS } from "../channels";

/**
 * Knotfy Assistant for sellers. Two steps, like the admin assistant: the model picks read-only lookups
 * and (optionally) ONE action to propose; we run the lookups and the model answers from the real data.
 * Actions never run here: the seller confirms a card in the chat, then lib code that the dashboard
 * buttons already use does the work (same checks, same plan charges). Chatting itself is free.
 */

export const LOOKUPS = {
  numbers: "Revenue, buyer chats and sales for the last N days, compared with the period before",
  channels: "Each place they post (Instagram bio, WhatsApp Status, TikTok…) ranked by revenue and chats, last N days",
  links: "Their links: name, address, live or paused, channels",
  plan: "Their plan or trial, days left, AI actions left, poster credits left",
  sales: "Their most recent logged sales",
} as const;
type Lookup = keyof typeof LOOKUPS;

export const ACTIONS = {
  design_poster: "Design 3 Signature posters in the chat from a short brief (what it's for, price, old price). Uses photos the seller attached in this chat, or their profile photos. Costs 1 poster credit for all 3.",
  edit_poster: "Change the poster shown in this chat: words, colour (emerald, gold, rose, royal, sunset, violet, ocean, jade, sunrise, aurora, plum), layout, photo (needs a poster already in the chat). Costs 1 poster credit.",
  write_post: "Write a social post/caption with their tracked link for a channel. Costs 1 AI action.",
  create_channel: "Add a tracked link for a new place they post (Instagram bio, WhatsApp Status, TikTok, Facebook, X, flyer/QR, website, paid ads, or a custom name). Free.",
  log_sale: "Record a sale: amount, where it came from (a channel name or the buyer's ref code), optional customer name. Free.",
  pause_link: "Pause one of their links (buyers see a paused page). Free.",
  resume_link: "Switch a paused link back on. Free.",
} as const;
export type ActionKind = keyof typeof ACTIONS;

const Action = z.object({
  kind: z.enum(Object.keys(ACTIONS) as [ActionKind, ...ActionKind[]]),
  summary: z.string().describe("One short line for the confirm button, e.g. 'Design 3 posters for the new Ankara bags, ₦25,000'"),
  brief: z.string().describe("design_poster/write_post: what it's about. edit_poster: the change wanted. Else ''"),
  price: z.string().describe("Price as the seller wrote it, or ''"),
  oldPrice: z.string().describe("Old price for a discount, or ''"),
  channel: z.string().describe("Channel name or key (e.g. 'Instagram bio', 'status'), or ''"),
  link: z.string().describe("Link address (slug) when they have several and named one, or ''"),
  amount: z.string().describe("log_sale amount, digits only, or ''"),
  customer: z.string().describe("log_sale customer name, or ''"),
  ref: z.string().describe("log_sale buyer ref code like IG-K7Q2, or ''"),
  lang: z.enum(["english", "pidgin"]).describe("Poster/post language; pidgin only if they asked or write in pidgin"),
  tone: z.enum(["friendly", "premium", "pidgin", "urgent"]).describe("Post tone"),
});
export type ProposedAction = z.infer<typeof Action>;

const Plan = z.object({
  lookups: z.array(z.object({ name: z.enum(Object.keys(LOOKUPS) as [Lookup, ...Lookup[]]), days: z.number().int().describe("1-365; 30 if not stated") })).describe("0-3 lookups needed to answer"),
  action: Action.nullable().describe("ONE thing to do for them if they asked for it (or clearly want it), else null"),
  reply: z.string().describe("If no lookups are needed: the full answer. Else ''"),
});
const Answer = z.object({ reply: z.string().describe("Answer in plain, warm words, 1-5 short sentences, citing the exact numbers. Use **bold** sparingly.") });

export const KNOWLEDGE = `What Knotfy is: a platform for businesses that sell on WhatsApp in Nigeria and Africa.
- Link: knotfy.com/<name> opens their WhatsApp chat in one tap. Each place they post gets its own channel link (e.g. /<name>/ig); chats arrive with a small ref code (IG-K7Q2) so Knotfy knows which post brought each chat.
- Sales: they log a sale (paste the buyer's first message with the ref, or a payment screenshot, or pick the channel) and Knotfy shows which channel made money.
- Trust/profile page: knotfy.com/p/<name> with photos, socials, delivery, payment and refund terms.
- Agent (Studio): writes posts and replies, finds old customers to message, and makes posters: Signature designs (Knotfy's elegant design with the seller's name, logo, photo, price and link; 3 options for 1 poster credit, ready in seconds, 11 colours incl. gradients), or a design from the poster library remade by the ✦ AI redesign (2 credits, ~1-2 minutes). Changes by asking, 1 credit each.
- Explore: a directory buyers browse by category and city; Pro sellers can be listed (Promote page). "Top of Explore" puts them first for ₦2,000/7 days.
- Boost: Knotfy runs Instagram/Facebook ads for them from ₦5,000; every chat from the ad is tracked.
- Ban switch: if WhatsApp bans their number, one tap moves every link to a backup number.
- Plans: Starter ₦3,000, Pro ₦5,500, Business ₦10,000 a month; 7-day free trial. Billing page to upgrade.
Dashboard pages: /dashboard (home), /dashboard/links, /dashboard/profile, /dashboard/sales, /dashboard/studio (agent), /dashboard/promote, /dashboard/customers, /dashboard/report, /dashboard/billing, /dashboard/settings.`;

type Ctx = { user: { id: string; name: string; businessName: string | null; currency: string; plan: string; planExpiresAt: Date | null; trialEndsAt: Date | null; suspendedAt: Date | null; tier: string | null } };

async function runLookup(c: Ctx, name: Lookup, days: number): Promise<string> {
  const u = c.user;
  const money = (k: number) => fmtMoney(k, u.currency);
  switch (name) {
    case "numbers": {
      const o = await getOverview(u.id, days);
      return `Last ${days} days: revenue ${money(o.totals.revenue)} (before: ${money(o.prev.revenue)}), buyer chats ${o.totals.handoffs} (before: ${o.prev.handoffs}), sales ${o.totals.sales} (before: ${o.prev.sales}).`;
    }
    case "channels": {
      const o = await getOverview(u.id, days);
      return `Channels, last ${days} days:\n` + (o.channels.slice(0, 10).map((r) => `- ${r.name} (/${r.slug}${r.key ? "/" + r.key : ""}): ${money(r.revenue)} from ${r.sales} sales, ${r.handoffs} chats`).join("\n") || "none yet");
    }
    case "links": {
      const ls = await db.link.findMany({ where: { userId: u.id }, include: { channels: true }, orderBy: { createdAt: "asc" } });
      return ls.map((l) => `- ${l.title}: knotfy.com/${l.slug} (${l.status}), channels: ${l.channels.map((c) => c.name).join(", ") || "none"}`).join("\n") || "No links yet.";
    }
    case "plan": {
      const a = access(u);
      const [q, cr] = await Promise.all([aiQuota(u), creditBalance(u)]);
      const plan = a.state === "pro" ? `${tierName(a.tier ?? u.tier)} plan${!a.paid || (a.tier && a.tier !== u.tier) ? " (given by the Knotfy team for a while; it goes back to their own plan after)" : ""}, ${a.daysLeft} days left` : a.state === "trial" ? `free trial (Pro features), ${a.daysLeft} days left` : a.state === "grace" ? "plan ended, grace days" : a.state === "expired" ? "plan ended, links paused" : a.state === "new" ? "no plan yet (trial starts with the first link)" : a.state;
      return `Plan: ${plan}. AI actions left this month: ${q.left} of ${q.limit}. Poster credits left: ${cr.left}.`;
    }
    case "sales": {
      const ss = await db.sale.findMany({ where: { link: { userId: u.id } }, orderBy: { createdAt: "desc" }, take: 8, include: { channel: { select: { name: true } }, customer: { select: { name: true } } } });
      return ss.map((s) => `- ${s.createdAt.toDateString()}: ${money(s.amount)} via ${s.channel?.name ?? "direct link"}${s.customer?.name ? `, ${s.customer.name}` : ""}`).join("\n") || "No sales logged yet.";
    }
  }
}

export type Turn = { role: "user" | "assistant"; text: string };

export async function think(c: Ctx, message: string, history: Turn[], ctx: { photos: number; hasPoster: boolean; postersOn?: boolean }) {
  if (!aiOn()) return { reply: "The assistant isn't switched on yet. Everything is still in your dashboard menu.", action: null as ProposedAction | null };
  const u = c.user;
  const today = new Date().toDateString();
  const system = `You are the Knotfy Assistant inside ${u.businessName ?? u.name}'s Knotfy dashboard. Be warm, brief and practical, like a sharp friend who knows the product. Today is ${today}.
${KNOWLEDGE}
You can look things up:\n${Object.entries(LOOKUPS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
You can propose ONE action, which the seller confirms before it runs:\n${Object.entries(ACTIONS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
Rules: only propose an action when they ask for it or clearly want it; fill only the fields you know (never invent prices, amounts or names). If something needed is missing (e.g. the amount for a sale), ask for it instead of proposing. When you propose, the reply says what will happen and what it costs. For anything you can't do, point them to the right dashboard page. Never claim something was done: actions run only after they confirm.
In this chat: ${ctx.photos} photo(s) attached${ctx.hasPoster ? "; a poster is showing (edit_poster can change it)" : ""}.${ctx.postersOn === false ? " Posters are COMING SOON: never propose design_poster or edit_poster; if asked, say poster design is coming soon." : ""}`;
  const convo = history.slice(-8).map((t) => `${t.role === "user" ? "Seller" : "Assistant"}: ${t.text}`).join("\n");
  const plan = await askJSON(Plan, system, `${convo}\nSeller: ${message}`, { effort: "low", maxTokens: 1500, name: "assistant-plan" });
  if (!plan) return { reply: "Sorry, I couldn't think that through just now. Try again in a moment.", action: null };
  const action = plan.action && (plan.action.kind !== "edit_poster" || ctx.hasPoster) ? plan.action : null;
  if (!plan.lookups.length) return { reply: plan.reply || (action ? action.summary : "How can I help?"), action };
  const data = await Promise.all(plan.lookups.slice(0, 3).map((l) => runLookup(c, l.name, Math.min(365, Math.max(1, l.days || 30)))));
  const ans = await askJSON(Answer, `${system}\nAnswer only from the data below. If it can't answer, say what's missing.`, `${convo}\nSeller: ${message}\n\nData:\n${data.join("\n\n")}${action ? `\n\nYou are also proposing: ${action.summary}` : ""}`, { effort: "low", maxTokens: 1200, name: "assistant-answer" });
  return { reply: ans?.reply ?? data.join("\n"), action };
}

/** Match a channel the seller named to one of their channels (name, key or preset). */
export function findChannel(links: { id: string; channels: { id: string; key: string; name: string }[] }[], name: string) {
  const q = name.trim().toLowerCase();
  if (!q) return null;
  for (const l of links) for (const c of l.channels) if (c.name.toLowerCase() === q || c.key === q) return { linkId: l.id, channelId: c.id };
  for (const l of links) for (const c of l.channels) if (c.name.toLowerCase().includes(q) || q.includes(c.name.toLowerCase().split(" ")[0])) return { linkId: l.id, channelId: c.id };
  return null;
}
export const presetFor = (name: string) => {
  const q = name.trim().toLowerCase();
  return CHANNEL_PRESETS.find((p) => p.key === q || p.name.toLowerCase() === q || p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase().split(" ")[0])) ?? null;
};
