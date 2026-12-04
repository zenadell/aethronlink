import "server-only";
import * as z from "zod/v4";
import { askJSON } from "../ai";
import { ACCENTS, PATTERNS, TYPES, type Accent, type Pattern, type TypeStyle } from "./image";

/**
 * Words for Knotfy's OWN ads (admin → Ad posters), written with the seller as the hero:
 * the scene they know, the after, one true fact, one action. Only claims that are true today.
 */

const TRUE_FACTS = `What is true about Knotfy today (use only these, never invent numbers, prices, reviews or results):
- A seller gets one link (knotfy.com/their-name): a professional page with their logo, photos, products and prices, delivery, payment and refund info, and ALL their socials (Instagram, TikTok, Facebook, X, YouTube, Snapchat, Threads, Telegram, website). WhatsApp is the order button.
- Buyers can see the seller is real before they chat: a trust page, so fewer "are you real?" questions.
- An AI assistant writes their posts, captions and WhatsApp Status for them.
- It shows which post and which channel brought each chat and each sale.
- It makes posters for their products.
- New sellers get a 7-day free trial with every feature (after that it's a paid plan: never say "free forever" or "free" alone).
Never say or suggest: that Knotfy replies to buyers or chats for the seller (no auto-reply, no "answers while you sleep"), that it names products from photos, any number of users or sales, or anything not listed above.`;

const VOICE = `You write ads for Knotfy, made for small businesses that sell on WhatsApp, Instagram and TikTok, in Nigeria and everywhere.
The SELLER is the hero, never Knotfy: paint the moment they know (a buyer asks "how much?" then vanishes, "are you real?", sending the same photos again and again), then the after (buyers trust them, the chat that arrives is ready to pay). Benefit, not feature. Short, confident, premium, plain words. No emojis, no hashtags, no exclamation marks.
${TRUE_FACTS}`;

const SigCopy = z.object({
  kicker: z.string().describe("2-4 words above the headline, e.g. 'For WhatsApp sellers'"),
  headline: z.string().describe("The big words, max 7 words, about the seller's win"),
  sub: z.string().describe("One supporting line, max 16 words, one true fact as a benefit"),
  cta: z.string().describe("Button, max 3 words, e.g. 'Get your link', 'Try it free'"),
  points: z.array(z.string()).describe("steps layout: 3 short steps (max 5 words each). Otherwise []"),
  stat: z.string().describe("stat/badge layout: 1-3 words that are TRUE, e.g. '7 DAYS FREE', 'ONE LINK'. Otherwise ''"),
  accent: z.enum(Object.keys(ACCENTS) as [Accent, ...Accent[]]),
  type: z.enum(Object.keys(TYPES) as [TypeStyle, ...TypeStyle[]]),
  pattern: z.enum(PATTERNS),
});
export type SigSuggestion = z.infer<typeof SigCopy>;

export async function suggestSignature(brief: string, layout: string): Promise<SigSuggestion | null> {
  return askJSON(SigCopy, `${VOICE}\nYou are filling Knotfy's own poster template (layout: ${layout}). The poster already shows the Knotfy logo and knotfy.com.`, `What this ad should say (from the founder): ${brief || "Get sellers to create their free Knotfy link."}`, { effort: "low", maxTokens: 1500, name: "ad_signature_copy" });
}

const SwapCopy = z.object({
  lines: z.array(z.object({ id: z.string(), text: z.string() })).describe("New words for every line, same ids, in the same order"),
});

/** New words for a finished design, line by line, each about as long as the words it replaces. */
export async function suggestSwap(brief: string, lines: { id: string; text: string; room: number }[]) {
  const list = lines.map((l) => `${l.id}: "${l.text}" (max ${l.room} characters)`).join("\n");
  const out = await askJSON(SwapCopy, `${VOICE}
You are rewriting the words of a finished poster design so it becomes a Knotfy ad. The design stays exactly as it is; only the words in each line change.
Rules:
- Keep each line's job: the big headline stays the headline (it may be split across lines: write it so each part reads well on its own line), a small label stays a label, a button stays a button (a short action), a web address becomes knotfy.com, a brand or company name becomes Knotfy, a handle becomes @knotfy.
- Never go over a line's character limit; aim for about the same length as the original words.
- Keep the original's letter case style (ALL CAPS lines stay all caps).
- Lines that are only decoration (page numbers, "01", tiny marks) can stay as they are.`, `What this ad should say (from the founder): ${brief || "Get sellers to create their free Knotfy link."}\n\nLines on the poster:\n${list}`, { effort: "low", maxTokens: 2000, name: "ad_swap_copy" });
  if (!out) return null;
  const byId = new Map(out.lines.map((l) => [l.id, l.text.trim()]));
  return Object.fromEntries(lines.map((l) => [l.id, (byId.get(l.id) ?? l.text).slice(0, Math.max(l.room, l.text.length))]));
}

export type { Accent, Pattern, TypeStyle };
