import "server-only";
import * as z from "zod/v4";
import { db } from "../db";
import { askJSON } from "../ai";
import { KNOWLEDGE } from "../assistant/brain";
import { featureOn } from "../features";
import { phaseOf, playFor, STRATEGY, type PlayDay } from "./playbook";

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

/** Writes one post. With a screenshot, the post is about what the screenshot shows; with a script day, exactly that day. */
export async function writePost(o: { note?: string; screenshot?: string | null; play?: { n: number; day: PlayDay } }) {
  const recent = await recentTopics();
  if (o.play) {
    const { n, day: d } = o.play;
    const ph = phaseOf(n);
    const date = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
    const Scripted = Post.extend({ layout: z.enum([d.layout]).describe(`Always '${d.layout}'`) });
    return askJSON(Scripted, `${RULES}\n\n${STRATEGY}`, `Today is ${date}. This is DAY ${n} of Knotfy's launch script (phase "${ph.name}": ${ph.goal}).
TODAY'S POST, follow it exactly:
- Title: ${d.title}
- What to say: ${d.brief}
- First line of every caption (keep this idea; adapt the wording per platform): "${d.hook}"
- End with this ask: "${d.cta}"
- Layout: ${d.layout}${d.layout === "steps" ? " (exactly 3 points on the image)" : d.layout === "stat" ? " (the stat must be a TRUE product fact from the brief)" : ""}
The image text (kicker, headline, sub, cta) must express the same idea in very few words. The headline can be the hook itself if it fits in 8 words.
If today is a notable Nigerian moment (payday at month-end, a public holiday, Black Friday, Christmas, New Year, Valentine's, Easter, Sallah), you may mention it in the captions, but keep today's topic.
Topic field: "${d.title}".`, { effort: "medium", maxTokens: 3500, name: "marketing_post" });
  }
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

/* ── The launch script: which day of it today is ── */
const START_KEY = "marketing:start";
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** The day the script started (set the first time it runs, or when the founder restarts it). */
export async function scriptStart(create = false) {
  const row = await db.setting.findUnique({ where: { key: START_KEY } }).catch(() => null);
  if (row?.value || !create) return row?.value ?? null;
  const today = lagosDay();
  await db.setting.upsert({ where: { key: START_KEY }, update: { value: today }, create: { key: START_KEY, value: today } });
  return today;
}
export async function restartScript(from = lagosDay()) {
  await db.setting.upsert({ where: { key: START_KEY }, update: { value: from }, create: { key: START_KEY, value: from } });
}
/** Script day number for a calendar day (1 = the start day). */
export async function scriptDay(day = lagosDay(), create = false) {
  const start = await scriptStart(create);
  return start ? Math.max(1, daysBetween(start, day) + 1) : null;
}

/** Library designs that suit a Knotfy post (tech, phone, business, general, sale), best match first. */
async function designsFor(d: PlayDay) {
  const { topPicks } = await import("../posters/library");
  const brief = `${d.title} ${d.hook} app phone business online shop technology`;
  const picks = [...(await topPicks(brief, "services", 3)), ...(await topPicks(brief, null, 6))];
  return [...new Map(picks.map((x) => [x.id, x])).values()].slice(0, 3).map((x) => x.id);
}

/**
 * Creates the day's post if there isn't one yet (the daily job, 10am Lagos). It follows the launch
 * script. On a designer day it picks 3 library designs and emails the founder to approve the paid
 * image engine; nothing is painted until they do (and by 6pm it falls back to a Signature design).
 */
export async function ensureDailyDraft(day = lagosDay()) {
  if (await db.marketingPost.findFirst({ where: { day, source: "auto" }, select: { id: true } })) return { created: false };
  const n = (await scriptDay(day, true))!;
  const play = playFor(n);
  const p = await writePost({ play: { n, day: play } });
  if (!p) return { created: false, error: "AI unavailable" };
  const engineOn = play.format === "designer" && (await (await import("../posters/premium")).premiumOn().catch(() => false));
  const choices = engineOn ? await designsFor(play).catch(() => []) : [];
  const designer = play.format === "designer" && choices.length > 0;
  const row = await db.marketingPost.create({
    data: { day, source: "auto", playDay: n, topic: p.topic.slice(0, 80), layout: p.layout, copy: JSON.stringify(p.copy), captions: JSON.stringify(p.captions), format: designer ? "designer" : "signature", design: designer ? "waiting" : "", choices: choices.join(",") },
    select: { id: true },
  });
  if (designer) await emailDesignApproval({ id: row.id, n, title: play.title, headline: p.copy.headline }).catch(() => null);
  return { created: true, id: row.id, day: n, designer };
}

/** "A designer poster is waiting for your OK": to the Knotfy inbox. */
async function emailDesignApproval(o: { id: string; n: number; title: string; headline: string }) {
  const { sendEmail } = await import("../email");
  const { renderEmail } = await import("../mail/template");
  const { esc } = await import("../mail/template");
  const { APPROVE_BY } = await import("./playbook");
  const { log } = await import("../syslog");
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com";
  const to = process.env.MARKETING_EMAIL || process.env.EMAIL_REPLY_TO || "hello@knotfy.com";
  const subject = `Approve today's designer poster (day ${o.n}: ${o.title})`;
  const res = await sendEmail({ to, subject, html: renderEmail({
    preheader: "The launch script wants a designer poster today. It waits for your OK.",
    heading: "Today's post needs your OK",
    blocks: [
      { type: "p", html: `Day ${o.n} of the launch script is a <b>designer poster</b>: a library design remade for Knotfy by the image engine (about $0.06).` },
      { type: "rows", items: [{ label: "Topic", value: o.title }, { label: "Headline", value: o.headline }, { label: "Approve by", value: `${APPROVE_BY} Lagos time` }] },
      { type: "note", html: esc(`The script already picked 3 designs. Open Marketing, choose one and press Approve. If you don't, the post uses our own Signature design at ${APPROVE_BY} so the day isn't missed.`) },
    ],
    cta: { label: "Open Marketing", url: `${app}/admin/marketing#post-${o.id}` },
  }) });
  log("email", res.ok ? "info" : "error", res.ok ? `“${subject}” sent` : `“${subject}” NOT sent`, { kind: "marketing-approval", to: to.replace(/^(.{2}).*(@.*)$/, "$1•••$2") });
}

/** Designer posters not approved by 6pm (or from an earlier day) fall back to the Signature design. */
export async function expireWaitingDesigns() {
  const { APPROVE_BY } = await import("./playbook");
  const today = lagosDay();
  const now = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Lagos" });
  const where = now >= APPROVE_BY ? { design: "waiting", day: { lte: today } } : { design: "waiting", day: { lt: today } };
  await db.marketingPost.updateMany({ where, data: { design: "declined", designError: "Not approved in time: this post uses the Signature design." } });
  // A designer poster still "working" after 6 minutes was cut off by the time limit.
  await db.marketingPost.updateMany({ where: { design: "working", updatedAt: { lt: new Date(Date.now() - 6 * 6e4) } }, data: { design: "failed", designError: "The engine took too long. Try again, or use the Signature design." } });
}

export const parseCopy = (s: string): PostCopy => ({ kicker: "", headline: "", sub: "", cta: "Start free", points: [], stat: "", ...(JSON.parse(s || "{}") as Partial<PostCopy>) });
export const parseCaptions = (s: string): Partial<PostCaptions> => JSON.parse(s || "{}") as Partial<PostCaptions>;
