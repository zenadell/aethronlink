import "server-only";
import { timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { fmtMoney } from "./money";
export { numbersIn, phoneKey, readSip } from "./calls-sip";

/**
 * Call assistant: shared pieces for the seller page, the admin page and the voice server's API.
 *
 * How a call finds its seller: every seller forwards missed calls from their own number to ONE shared
 * Knotfy line. The phone network marks a forwarded call with the number that was originally dialled
 * (SIP "Diversion" or "History-Info"). The voice server passes us the call's SIP details, we pull the
 * numbers out of those headers and match them against sellers' saved numbers. If the network hides it,
 * the assistant asks the caller which business they wanted and looks it up by name.
 */

export const AGENT_NAME = process.env.VOICE_AGENT_NAME || "knotfy-receptionist";

/** Voices the seller can choose (Gemini Live voices), in plain words. */
export const VOICES = [
  { id: "Kore", label: "Calm and clear", sex: "Female" },
  { id: "Aoede", label: "Warm and friendly", sex: "Female" },
  { id: "Leda", label: "Young and bright", sex: "Female" },
  { id: "Charon", label: "Deep and steady", sex: "Male" },
  { id: "Puck", label: "Upbeat and lively", sex: "Male" },
  { id: "Orus", label: "Firm and professional", sex: "Male" },
] as const;
export const VOICE_IDS: string[] = VOICES.map((v) => v.id);

/** The voice server signs every request with VOICE_AGENT_SECRET (Vercel and Render share it). */
export function voiceAuthorized(req: Request) {
  const want = process.env.VOICE_AGENT_SECRET ?? "";
  const got = req.headers.get("x-voice-secret") ?? "";
  if (want.length < 24 || got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export function liveKitConfig() {
  const url = process.env.LIVEKIT_URL ?? "";
  const apiKey = process.env.LIVEKIT_API_KEY ?? "";
  const apiSecret = process.env.LIVEKIT_API_SECRET ?? "";
  return { url, apiKey, apiSecret, ready: !!(url && apiKey && apiSecret) };
}

/** Knotfy's shared phone line, as set in Admin → Call assistant (shown to sellers in the forwarding codes). */
export async function knotfyLine() {
  const row = await db.setting.findUnique({ where: { key: "calls:line" } }).catch(() => null);
  return row?.value ?? "";
}

export function monthStart(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

export async function minutesUsed(userId: string) {
  const r = await db.callLog.aggregate({ where: { userId, startedAt: { gte: monthStart() }, channel: "phone" }, _sum: { seconds: true } });
  return Math.ceil((r._sum.seconds ?? 0) / 60);
}

/** Forwarding codes (standard GSM codes; work on MTN, Airtel, Glo and 9mobile). # is encoded for tel: links. */
export function forwardCodes(line: string) {
  // Nigerian lines are dialled in local form (0201…), which every network accepts for forwarding.
  const n = line.replace(/[^\d+]/g, "").replace(/^\+234/, "0");
  return [
    { key: "noanswer", label: "When I don't pick up", code: `**61*${n}#` },
    { key: "busy", label: "When I'm on another call or decline", code: `**67*${n}#` },
    { key: "off", label: "When my phone is off or has no network", code: `**62*${n}#` },
  ];
}
export const CANCEL_CODE = "##002#";

type Seller = Awaited<ReturnType<typeof sellerFor>>;

/** Everything the assistant needs about one seller. */
export async function sellerFor(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, name: true, businessName: true, currency: true, suspendedAt: true } });
  if (!user || user.suspendedAt) return null;
  const link = await db.link.findFirst({
    where: { userId, status: "active" },
    orderBy: { createdAt: "asc" },
    select: { id: true, slug: true, title: true, bio: true, city: true, category: true, categoryLabel: true, deliveryTime: true, deliveryAreas: true, paymentMethods: true, refundPolicy: true, primaryPhone: true,
      photos: { where: { kind: "photo" }, orderBy: { position: "asc" }, select: { name: true, price: true } } },
  });
  const agent = await db.callAgent.findUnique({ where: { userId } });
  return { user, link, agent };
}

export function businessName(s: NonNullable<Seller>) {
  return (s.link?.title || s.user.businessName || s.user.name || "the business").trim();
}

/** The assistant's briefing: who it works for, what it knows, and how to behave. Plain and strict. */
export function briefing(s: NonNullable<Seller>, opts: { test: boolean }) {
  const name = businessName(s);
  const owner = (s.user.name || "").split(" ")[0] || "the owner";
  const L = s.link;
  const products = (L?.photos ?? []).filter((p) => p.name || p.price != null).map((p) => `- ${p.name || "Unnamed item"}${p.price != null ? `: ${fmtMoney(p.price, s.user.currency)}` : ""}`);
  const facts = [
    L?.categoryLabel || L?.category ? `What they sell: ${L?.categoryLabel || L?.category}` : "",
    L?.bio ? `About: ${L.bio}` : "",
    L?.city ? `Location: ${L.city}` : "",
    L?.deliveryTime ? `Delivery time: ${L.deliveryTime}` : "",
    L?.deliveryAreas ? `Delivers to: ${L.deliveryAreas}` : "",
    L?.paymentMethods ? `Payment: ${L.paymentMethods}` : "",
    L?.refundPolicy ? `Refunds and returns: ${L.refundPolicy}` : "",
    L?.slug ? `Their Knotfy page (photos, prices, WhatsApp button): knotfy.com/${L.slug}` : "",
  ].filter(Boolean);
  const greeting = s.agent?.greeting?.trim() || `Hello, you've reached ${name}. I'm ${owner}'s assistant. How can I help you today?`;

  return `You are the phone assistant for ${name}, answering calls ${owner} couldn't pick up. You speak for the business, warmly and briefly, like a sharp Nigerian front-desk person. ${opts.test ? "This is a TEST call: the owner is trying you out from their dashboard." : ""}

Start with exactly: "${greeting}"

How to behave:
- Be honest that you are ${owner}'s assistant, not ${owner}. If asked whether you are a person or AI, say you're an AI assistant that takes messages for ${owner}.
- Speak the caller's language. Default to clear Nigerian English; if they speak Pidgin, Yoruba, Igbo or Hausa, reply in it as best you can. Short sentences. One question at a time.
- Answer only from the facts below. Never invent prices, stock, discounts, delivery dates or policies. If you don't know, say ${owner} will confirm when they call back.
- Never take payment, card numbers, bank PINs or passwords. If they want to pay, say ${owner} will send payment details.
- Your job on every call: understand what they want, then collect their name and the best number to reach them (confirm the number by reading it back), plus any details that matter (item, size, colour, quantity, date, time, delivery area).
- As soon as you have what they want and how to reach them, call save_message. Then tell them ${owner} will get back to them soon, ask if there's anything else, and say a warm goodbye.
- When the caller has said goodbye or has nothing more, call end_call.
- Keep the call under 4 minutes.

Facts about ${name}:
${facts.join("\n") || "- (The owner hasn't filled in their page yet. Take a message.)"}
${products.length ? `\nProducts and prices:\n${products.join("\n")}` : ""}
${s.agent?.notes?.trim() ? `\nMore from ${owner}:\n${s.agent.notes.trim()}` : ""}`.trim();
}

/** When the network hid which number was dialled: find businesses (with the assistant on) by what the caller says. */
export async function findBusinesses(q: string) {
  const words = q.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !["the", "and", "for", "from", "shop", "store", "business"].includes(w)).slice(0, 5);
  if (!words.length) return [];
  const agents = await db.callAgent.findMany({ where: { enabled: true }, select: { userId: true }, take: 2000 });
  if (!agents.length) return [];
  const links = await db.link.findMany({ where: { userId: { in: agents.map((a) => a.userId) }, status: "active" }, select: { userId: true, title: true, city: true } });
  return links
    .map((l) => ({ ...l, score: words.filter((w) => l.title.toLowerCase().includes(w)).length }))
    .filter((l) => l.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ userId, title, city }) => ({ userId, title, city }));
}
