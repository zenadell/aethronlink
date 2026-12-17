import { AUTHOR, POSTS } from "@/lib/blog";

export const dynamic = "force-static";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The blog as a feed, for news apps and other sites. */
export function GET() {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const items = POSTS.map((p) => `<item><title>${esc(p.title)}</title><link>${base}/blog/${p.slug}</link><guid>${base}/blog/${p.slug}</guid><pubDate>${new Date(`${p.date}T08:00:00Z`).toUTCString()}</pubDate><dc:creator>${AUTHOR.name}</dc:creator><category>${p.tag}</category><description>${esc(p.excerpt)}</description></item>`).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>The Knotfy blog</title><link>${base}/blog</link><description>Guides for people who buy and sell on WhatsApp, Instagram and TikTok.</description><language>en</language>${items}</channel></rss>`, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
