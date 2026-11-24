import "server-only";
import * as z from "zod/v4";
import { db } from "../db";
import { askJSON } from "../ai";
import { KNOWLEDGE } from "../assistant/brain";
import { featureOn } from "../features";

/**
 * Knotfy markets itself: one post a day, written from what the product really does (never invented
 * numbers, customers or reviews), with a branded image drawn by our own renderer (no image AI cost).
 */

export const PLATFORMS = ["instagram", "facebook", "x", "tiktok", "linkedin", "threads", "whatsapp"] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_NAMES: Record<Platform, string> = { instagram: "Instagram", facebook: "Facebook", x: "X", tiktok: "TikTok", linkedin: "LinkedIn", threads: "Threads", whatsapp: "WhatsApp Channel" };
export const LAYOUTS = ["statement", "steps", "stat", "phone"] as const;
export type Layout = (typeof LAYOUTS)[number];

/** Themes the daily post rotates through, so the feed covers the whole product over a couple of weeks. */
const THEMES = [
  "Ban switch: one tap moves every link to a backup number if WhatsApp bans you",
  "Channel links: a different link for IG bio, WhatsApp Status and TikTok, so you see which post made money",
  "Ref codes: every chat arrives with a small code that says where the buyer came from",
  "Your agent writes captions and replies to buyers for you",
  "Trust profile page: photos, delivery, payment and refund promises in one link",
  "Log a sale in seconds: paste the buyer's message or a payment screenshot",
  "Explore: buyers find sellers by category and city",
  "Boost: Knotfy runs Instagram/Facebook ads for you and tracks every chat",
  "Weekly report: what sold, where it came from, what to do next",
  "Win back old customers with a message your agent writes",
  "7-day free trial, then plans from ₦3,000 a month",
  "A practical WhatsApp selling tip (educational, mentions Knotfy lightly)",
  "Building Knotfy in public: why we're making selling on WhatsApp easier for Nigerian businesses",
] as const;
const POSTER_THEME = "Poster maker: pro designs filled with your price, photos and link, then change anything by asking";

const Copy = z.object({
  kicker: z.string().describe("2-3 words above the headline, e.g. 'BAN SWITCH', 'SELLER TIP'"),
  headline: z.string().describe("The big words on the image, max 8 words, punchy, no emojis"),
  sub: z.string().describe("One supporting line on the image, max 18 words"),
  cta: z.string().describe("Button text on the image, max 4 words, e.g. 'Start free'"),
  points: z.array(z.string()).describe("For the 'steps' layout: exactly 3 short steps (max 7 words each). Else []"),
  stat: z.string().describe("For the 'stat' layout: a short TRUE product fact like '1 tap', '7 days free', '₦3,000/mo'. Else ''"),
});
const Captions = z.object({
  instagram: z.string().describe("Instagram caption: hook line, 2-4 short lines, 'Link in bio' or knotfy.com, then 5-8 relevant hashtags (#WhatsAppBusiness #SmallBusinessNigeria ...)"),
  facebook: z.string().describe("Facebook: friendly, 2-4 short paragraphs, ends with https://knotfy.com"),
  x: z.string().describe("X post: max 260 characters including https://knotfy.com, 0-2 hashtags"),
  tiktok: z.string().describe("TikTok photo post caption: short, casual (light pidgin ok), 4-6 hashtags"),
  linkedin: z.string().describe("LinkedIn: professional, building-in-public voice, 3-5 short paragraphs, ends with https://knotfy.com, 2-3 hashtags"),
  threads: z.string().describe("Threads: conversational, max 400 characters, includes knotfy.com"),
  whatsapp: z.string().describe("WhatsApp Channel update: 2-4 short lines with *bold* key words, ends with https://knotfy.com"),
});
const Post = z.object({
  topic: z.string().describe("Short name of today's theme, e.g. 'Ban switch'"),
  layout: z.enum(["statement", "steps", "stat"]).describe("statement = one strong message; steps = 3 steps; stat = one TRUE short fact"),
  copy: Copy,
  captions: Captions,
});
const ShotPost = Post.extend({ layout: z.enum(["phone"]).describe("Always 'phone': the screenshot sits in a phone frame") });
export type PostCopy = z.infer<typeof Copy>;
export type PostCaptions = z.infer<typeof Captions>;

const RULES = `You are the social media manager of Knotfy (knotfy.com). Knotfy's audience: small businesses in Nigeria that sell on WhatsApp, Instagram and TikTok (fashion, beauty, hair, food, gadgets...).
${KNOWLEDGE}
Voice: warm, confident, clear, a little playful; Nigerian context (naira, Lagos, Status, DMs), plain English. Premium and restrained, never cringe or spammy.
Hard rules: NEVER invent numbers of users, sales, growth, testimonials, customer names or reviews. Only state real product facts from above. Prices and the free trial are real. No emojis on the image text; a few in captions are fine. Every caption must make sense on its own.`;

export const lagosDay = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });

async function recentTopics() {
  const rows = await db.marketingPost.findMany({ orderBy: { createdAt: "desc" }, take: 14, select: { topic: true } });
  return rows.map((r) => r.topic).filter(Boolean);
}

/** Writes one post. With a screenshot, the post is about what the screenshot shows. */
export async function writePost(o: { note?: string; screenshot?: string | null }) {
  const recent = await recentTopics();
  const themes = [...THEMES, ...((await featureOn("posters")) ? [POSTER_THEME] : [])];
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
  if (o.screenshot) {
    return askJSON(ShotPost, RULES, {
      text: `Today is ${today}. The founder sent this screenshot of Knotfy on their phone${o.note ? ` with this note: "${o.note}"` : ""}.
Work out which feature or screen it shows and write a post about it. The screenshot will appear in a phone frame on the image, so the headline should frame what people are looking at.`,
      images: [o.screenshot],
    }, { effort: "medium", maxTokens: 3500, name: "marketing_post" });
  }
  return askJSON(Post, RULES, `Today is ${today}.
${o.note ? `The founder wants today's post to be about: "${o.note}".` : `Pick today's theme from this list, avoiding the recent ones. If today is a notable Nigerian date (end-of-month payday, a public holiday, Black Friday, Christmas, Valentine's), you may tie the theme to it.\n${themes.map((t) => `- ${t}`).join("\n")}`}
Recent topics (don't repeat): ${recent.join("; ") || "none yet"}
Choose the layout that fits best. Use 'stat' only with a real fact.`, { effort: "medium", maxTokens: 3500, name: "marketing_post" });
}

/** Creates the day's draft if there isn't one yet (used by the daily job). */
export async function ensureDailyDraft(day = lagosDay()) {
  if (await db.marketingPost.findFirst({ where: { day, source: "auto" }, select: { id: true } })) return { created: false };
  const p = await writePost({});
  if (!p) return { created: false, error: "AI unavailable" };
  const row = await db.marketingPost.create({ data: { day, source: "auto", topic: p.topic.slice(0, 80), layout: p.layout, copy: JSON.stringify(p.copy), captions: JSON.stringify(p.captions) }, select: { id: true } });
  return { created: true, id: row.id };
}

export const parseCopy = (s: string): PostCopy => ({ kicker: "", headline: "", sub: "", cta: "Start free", points: [], stat: "", ...(JSON.parse(s || "{}") as Partial<PostCopy>) });
export const parseCaptions = (s: string): Partial<PostCaptions> => JSON.parse(s || "{}") as Partial<PostCaptions>;
