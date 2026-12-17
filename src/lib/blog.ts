/**
 * Knotfy blog. The words live in lib/posts/<slug>.ts as light markdown, the pictures in public/blog/<slug>/.
 * A block is whatever sits between two blank lines:
 *   ## heading, ### small heading · - bullets · 1. steps · | a | b | table (first row is the header)
 *   !name | alt text | caption = picture · ```Title … ``` = something to copy · "? question" then the answer = FAQ
 * Inside text: **bold** and [link](url).
 */
import { body as likeButDontBuy } from "./posts/why-people-like-but-dont-buy";
import { body as checkSeller } from "./posts/how-to-check-an-online-seller";
import { body as pricing } from "./posts/how-to-price-what-you-sell";
import { body as refunds } from "./posts/refund-policy-for-online-sellers";
import { body as whichPost } from "./posts/which-post-made-you-money";
import { body as status } from "./posts/sell-more-on-whatsapp-status";
import { body as ban } from "./posts/protect-your-business-from-a-whatsapp-ban";

export type Post = { slug: string; title: string; seoTitle?: string; excerpt: string; date: string; updated?: string; tag: string; coverAlt: string; body: string; minutes: number };
export type Block =
  | { t: "h2" | "h3"; text: string; id: string } | { t: "p"; text: string } | { t: "ul" | "ol"; items: string[]; start: number }
  | { t: "img"; name: string; alt: string; caption: string } | { t: "table"; head: string[]; rows: string[][] }
  | { t: "copy"; title: string; text: string } | { t: "faq"; q: string; a: string };

export const AUTHOR = { name: "Tim Nweke", role: "Founder of Knotfy" };

const minutes = (body: string) => Math.max(3, Math.round(body.split(/\s+/).length / 220));
const post = (p: Omit<Post, "minutes">): Post => ({ ...p, minutes: minutes(p.body) });

export const POSTS: Post[] = [
  post({
    slug: "why-people-like-but-dont-buy", tag: "Selling", date: "2026-12-17",
    title: "Why people like your posts but don't buy",
    excerpt: "Between a like and a payment there's a short road with five places where buyers quietly turn back. Here's how to find yours and fix it this week.",
    coverAlt: "A seller sits on a stool looking at her phone. Hearts float around her, with 148 likes and 0 orders.", body: likeButDontBuy,
  }),
  post({
    slug: "how-to-check-an-online-seller", tag: "Buying safely", date: "2026-12-17",
    title: "How to check an online seller before you send money", seoTitle: "How to check an online seller in Nigeria before you pay",
    excerpt: "Six checks that take about ten minutes, the signs worth worrying about, and exactly what to do in the first hour if you've already paid the wrong person.",
    coverAlt: "A man thinks carefully between two phones showing the same bag at the same price.", body: checkSeller,
  }),
  post({
    slug: "how-to-price-what-you-sell", tag: "Money", date: "2026-12-17",
    title: "How to price what you sell, with the full sums", seoTitle: "How to price your products: a simple guide for online sellers",
    excerpt: "She thought she made ₦6,000 on every bag. It was ₦2,700. We take one price apart, naira by naira, so you can do the same with yours.",
    coverAlt: "A grandmother in a green headwrap thinks about the price of three handbags.", body: pricing,
  }),
  post({
    slug: "refund-policy-for-online-sellers", tag: "Trust", date: "2026-12-17",
    title: "“No refund” isn't always legal. Here's a better policy to copy", seoTitle: "Refund policy for online sellers in Nigeria: the law and a free template",
    excerpt: "A company in Enugu was ordered to pay ₦500,000 over its no-refund policy. What Nigerian law says in plain words, and a policy you can paste today.",
    coverAlt: "A seller and a happy customer on either side of a signed returns and refunds policy.", body: refunds,
  }),
  post({
    slug: "which-post-made-you-money", tag: "Growth", date: "2026-11-18", updated: "2026-12-17",
    title: "How to find out which post actually made you money",
    excerpt: "Ninety chats from one app, eighteen from another, and the eighteen made more than three times the money (our example). How to see the same thing for your own business, for free.",
    coverAlt: "A seller smiles at her phone beside bars comparing Instagram, TikTok, Status and a flyer. Status is the tallest.", body: whichPost,
  }),
  post({
    slug: "sell-more-on-whatsapp-status", tag: "Selling", date: "2026-11-18", updated: "2026-12-17",
    title: "7 habits of sellers who get paid from WhatsApp Status", seoTitle: "How to sell on WhatsApp Status: 7 habits that work",
    excerpt: "The people watching your Status already have your number. Seven habits, a week of posts to copy, and a follow-up message that doesn't beg.",
    coverAlt: "A seller holds up her phone beside three Status posts showing a cake, small chops and a dress with their prices.", body: status,
  }),
  post({
    slug: "protect-your-business-from-a-whatsapp-ban", tag: "Protection", date: "2026-11-18", updated: "2026-12-17",
    title: "What to do before WhatsApp bans your business number", seoTitle: "WhatsApp banned my business number: what to do, and how to prepare",
    excerpt: "When a number is banned you can't open your chats or your backup. One hour of preparation today keeps your customers, and here's what to do if it's too late.",
    coverAlt: "A shocked seller beside a phone that says this number can't use WhatsApp, while customers' messages pile up.", body: ban,
  }),
];

const cells = (l: string) => l.replace(/^\|\s*|\s*\|$/g, "").split(/\s*\|\s*/);
export const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*/g, "");
const idOf = (s: string) => plain(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function blocksOf(body: string): Block[] {
  const out: Block[] = [];
  // Things to copy may hold blank lines, so they're lifted out first.
  for (const [i, part] of body.split("```").entries()) {
    if (i % 2) { const nl = part.indexOf("\n"); out.push({ t: "copy", title: part.slice(0, nl).trim(), text: part.slice(nl + 1).trim() }); continue; }
    for (const raw of part.split(/\n\s*\n/)) {
      const b = raw.trim(), lines = b.split("\n");
      if (!b) continue;
      if (b.startsWith("### ")) out.push({ t: "h3", text: b.slice(4), id: idOf(b.slice(4)) });
      else if (b.startsWith("## ")) out.push({ t: "h2", text: b.slice(3), id: idOf(b.slice(3)) });
      else if (b.startsWith("!")) { const [name, alt, caption] = b.slice(1).split(" | "); out.push({ t: "img", name, alt, caption }); }
      else if (b.startsWith("|")) { const [head, ...rows] = lines.map(cells); out.push({ t: "table", head, rows }); }
      else if (b.startsWith("? ")) out.push({ t: "faq", q: lines[0].slice(2), a: lines.slice(1).join(" ") });
      else if (b.startsWith("- ")) out.push({ t: "ul", items: lines.map((l) => l.slice(2)), start: 1 });
      else if (/^\d+\. /.test(b)) out.push({ t: "ol", items: lines.map((l) => l.replace(/^\d+\. /, "")), start: parseInt(b) });
      else out.push({ t: "p", text: lines.join(" ") });
    }
  }
  return out;
}

export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug) ?? null;
export const fmtPostDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
