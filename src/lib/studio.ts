import "server-only";
import * as z from "zod/v4";
import { askJSON, imageBlock, VOICE } from "./ai";

export type Tone = "friendly" | "premium" | "pidgin" | "urgent";
export const TONES: { k: Tone; label: string; hint: string }[] = [
  { k: "friendly", label: "Friendly", hint: "Warm and chatty" },
  { k: "premium", label: "Premium", hint: "Calm, classy, few emojis" },
  { k: "pidgin", label: "Pidgin", hint: "Naija street-smart" },
  { k: "urgent", label: "Flash sale", hint: "Scarcity, act now" },
];
const TONE_GUIDE: Record<Tone, string> = {
  friendly: "Warm, chatty, 2-4 emojis max.",
  premium: "Calm, confident, minimal emojis (0-1), feels expensive.",
  pidgin: "Nigerian Pidgin English, playful and natural, the way Lagos sellers actually post. Keep it readable.",
  urgent: "Flash-sale energy: limited stock or time, but only claim scarcity if the seller said so; otherwise say 'while it lasts'.",
};

export type BizContext = { business: string; currency: string; delivery?: string; areas?: string; payment?: string; refund?: string; city?: string };
const ctxText = (b: BizContext) => [
  `Business: ${b.business}`, `Currency: ${b.currency}`,
  b.city && `Based in: ${b.city}`, b.delivery && `Delivery time: ${b.delivery}`, b.areas && `Delivers to: ${b.areas}`,
  b.payment && `Payment: ${b.payment}`, b.refund && `Refunds: ${b.refund}`,
].filter(Boolean).join("\n");

/* ── Post writer ── */
const PostSchema = z.object({
  variants: z.array(z.object({ hook: z.string().describe("Short label for this angle, e.g. 'Story', 'Price-first', 'Social proof'"), caption: z.string() })).describe("Exactly 3 captions, each a different angle"),
  status: z.string().describe("A WhatsApp Status version: under 160 characters"),
  hashtags: z.array(z.string()).describe("6-10 relevant hashtags without spaces, mix of local (e.g. #lagosvendor) and product tags"),
});
export type PostOut = { variants: { hook: string; caption: string }[]; status: string; hashtags: string[]; by: "ai" | "rules" };

export async function writePost(i: { product: string; price: string; tone: Tone; channel: string; link: string; image?: string; biz: BizContext }): Promise<PostOut | null> {
  const img = i.image ? imageBlock(i.image) : null;
  const sys = `${VOICE}
You write social posts that make people tap the seller's WhatsApp link. Each caption must:
- open with a hook in the first line (people decide in one second),
- say the price if one was given,
- end with a clear call to action and the exact link provided, on its own line. Never change or shorten the link.
- fit the platform: ${i.channel}. Instagram/TikTok: 3-6 short lines. WhatsApp Status: very short. Facebook: can be a little longer.
Tone: ${TONE_GUIDE[i.tone]}`;
  const content = [
    ...(img ? [img] : []),
    { type: "text" as const, text: `${ctxText(i.biz)}\n\nPlatform: ${i.channel}\nProduct: ${i.product}\nPrice: ${i.price || "not given"}\nLink to include: ${i.link}${img ? "\n\nThe photo shows the product. Describe what you can actually see." : ""}` },
  ];
  const out = await askJSON(PostSchema, sys, content, { effort: "medium", maxTokens: 4000 });
  if (!out || !out.variants.length) return null;
  const withLink = (c: string) => (c.includes(i.link) ? c : `${c.trim()}\n\n👉 ${i.link}`);
  return {
    variants: out.variants.slice(0, 3).map((v) => ({ hook: v.hook, caption: withLink(v.caption) })),
    status: withLink(out.status),
    hashtags: out.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`).replace(/\s+/g, "")).slice(0, 10),
    by: "ai",
  };
}

export function postByRules(i: { product: string; price: string; tone: Tone; link: string; biz: BizContext }): PostOut {
  const p = i.product.trim() || "our latest piece";
  const price = i.price.trim() ? ` for ${i.price.trim()}` : "";
  const del = i.biz.areas ? `Delivery: ${i.biz.areas}.` : i.biz.delivery ? `Delivery: ${i.biz.delivery}.` : "We deliver.";
  const pidgin = i.tone === "pidgin";
  return {
    variants: [
      { hook: "Straight to it", caption: pidgin ? `${p} don land${price} 🔥\nQuality wey go last.\n${del}\n\nTap make you order 👇\n${i.link}` : `New in: ${p}${price} ✨\n${del}\n\nTap to order on WhatsApp 👇\n${i.link}` },
      { hook: "Price-first", caption: `${i.price.trim() || "Best price"} only.\n${p}, ready to ship.\n\nChat us now 👇\n${i.link}` },
      { hook: "Trust", caption: `Real photos. Real delivery. ${i.biz.business}.\n${p}${price}.\n${i.biz.payment ? `Payment: ${i.biz.payment}. ` : ""}${del}\n\nOrder here 👇\n${i.link}` },
    ],
    status: `${p}${price}. Tap to order 👉 ${i.link}`,
    hashtags: ["#lagosvendor", "#naijabusiness", "#shoponline", "#abujavendor", "#supportsmallbusiness", "#whatsappbusiness"],
    by: "rules",
  };
}

/* ── Reply helper: answer a buyer from the seller's real policies ── */
const ReplySchema = z.object({
  reply: z.string().describe("The WhatsApp reply to send, ready to paste"),
  missing: z.string().describe("If the seller's info doesn't cover the question, say what they should add (e.g. 'Add your delivery fee to your trust page'). Else ''"),
});
export type ReplyOut = { reply: string; missing: string; by: "ai" | "rules" };

export async function draftReply(i: { message: string; tone: Tone; link?: string; biz: BizContext }): Promise<ReplyOut | null> {
  const sys = `${VOICE}
You draft the seller's WhatsApp reply to a buyer. Answer only from the seller's info below; if something isn't covered, reply politely without inventing it (e.g. "Let me confirm and get back to you in a few minutes") and flag it in 'missing'.
Move the buyer one step closer to paying: answer, then ask one easy closing question (size? colour? delivery address?).
Keep it to 1-4 short lines. Tone: ${TONE_GUIDE[i.tone]}`;
  const out = await askJSON(ReplySchema, sys, `${ctxText(i.biz)}\n\nBuyer wrote:\n${i.message.slice(0, 2000)}`, { effort: "low", maxTokens: 1500 });
  return out ? { ...out, by: "ai" } : null;
}

export function replyByRules(i: { message: string; biz: BizContext }): ReplyOut {
  const m = i.message.toLowerCase();
  const lines: string[] = ["Hi! Thanks for reaching out 😊"];
  let missing = "";
  if (/deliver|ship|location|abuja|lagos|send to/.test(m)) {
    if (i.biz.areas || i.biz.delivery) lines.push(["Yes, we deliver.", i.biz.areas && `${i.biz.areas}.`, i.biz.delivery && `Delivery time: ${i.biz.delivery}.`].filter(Boolean).join(" "));
    else missing = "Add your delivery areas and time to your trust page so replies can include them.";
  }
  if (/pay|account|transfer|card|pos/.test(m)) {
    if (i.biz.payment) lines.push(`Payment: ${i.biz.payment}.`);
    else missing = "Add your payment methods to your trust page.";
  }
  if (/refund|return|exchange/.test(m)) {
    if (i.biz.refund) lines.push(i.biz.refund);
    else missing = "Add your refund policy to your trust page.";
  }
  if (/price|how much|cost/.test(m)) lines.push("Let me send you the price list now.");
  lines.push("Which one would you like, and where should we deliver?");
  return { reply: lines.join("\n"), missing, by: "rules" };
}

/* ── Win-back: personal message to a quiet customer ── */
const WinSchema = z.object({ message: z.string() });

export async function winBack(i: { name: string; bought: string; days: number; orders: number; tone: Tone; biz: BizContext }): Promise<string | null> {
  const sys = `${VOICE}
Write one personal WhatsApp message from the seller to a past customer who hasn't bought in a while. It must feel like it came from a person, not a broadcast:
use their first name, mention what they bought before if known, give one gentle reason to come back (new stock, a small thank-you), and end with an easy question.
No discount unless the seller offered one. 2-4 short lines. Tone: ${TONE_GUIDE[i.tone]}`;
  const out = await askJSON(WinSchema, sys, `${ctxText(i.biz)}\n\nCustomer: ${i.name}\nOrders so far: ${i.orders}\nLast bought: ${i.bought || "unknown"}\nDays since last order: ${i.days}`, { effort: "low", maxTokens: 1000 });
  return out?.message ?? null;
}

export function winBackByRules(i: { name: string; bought: string; biz: BizContext }) {
  const first = i.name.split(" ")[0] || "there";
  return `Hi ${first}! It's ${i.biz.business} 😊 Thank you again for${i.bought ? ` the ${i.bought}` : " your last order"}.\nWe just got new pieces in and I thought of you. Want me to send pictures?`;
}
