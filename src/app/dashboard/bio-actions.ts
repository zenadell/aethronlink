"use server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { categoryName } from "@/lib/categories";

// Only these public profile sites are read (never any other address a seller types).
const HOSTS = /(^|\.)(instagram\.com|tiktok\.com|facebook\.com|fb\.com|x\.com|twitter\.com|linktr\.ee|selar\.co|bumpa\.shop|youtube\.com|threads\.net)$/i;

async function readPublicProfile(input: string): Promise<string> {
  let raw = input.trim().split(/\s+/)[0];
  if (/^@[\w.]{2,30}$/.test(raw)) raw = `https://www.instagram.com/${raw.slice(1)}/`;
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return ""; }
  if (url.protocol !== "https:" || !HOSTS.test(url.hostname)) return "";
  try {
    const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; KnotfyBot/1.0; +https://knotfy.com)", accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(6000) });
    const html = (await r.text()).slice(0, 300_000);
    const meta = (n: string) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*content=["']([^"']{1,600})`, "i"))?.[1] ?? "";
    const title = html.match(/<title[^>]*>([^<]{1,200})<\/title>/i)?.[1] ?? "";
    return [meta("og:title"), meta("og:description"), meta("description"), title].filter(Boolean).join("\n").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').slice(0, 1500);
  } catch { return ""; }
}

/**
 * "Write it for me": from a pasted social link, pasted bio/captions, or a few words, write the page's
 * description (search-friendly, true to what they gave). Free for everyone, 10 a day per account.
 */
export async function writeBio(input: { linkId: string; source: string }): Promise<{ bio?: string; error?: string }> {
  const user = await requireUser();
  const link = await db.link.findFirst({ where: { id: input.linkId, userId: user.id }, select: { title: true, city: true, category: true, photos: { where: { kind: "photo", name: { not: "" } }, select: { name: true }, take: 8 } } });
  if (!link) return { error: "Page not found." };
  const source = input.source.trim().slice(0, 2000);
  if (source.length < 3) return { error: "Paste your Instagram or TikTok link, your bio, or a few words about what you sell." };
  const key = `bioai:${user.id}:${new Date().toISOString().slice(0, 10)}`;
  const used = Number((await db.setting.findUnique({ where: { key } }).catch(() => null))?.value ?? 0);
  if (used >= 10) return { error: "That's 10 tries for today. You can still edit the text yourself." };
  await db.setting.upsert({ where: { key }, create: { key, value: "1" }, update: { value: String(used + 1) } }).catch(() => null);

  const looksLikeLink = /^(@[\w.]{2,30}|https?:\/\/|www\.|[\w-]+\.(com|net|ee|co|shop)\b)/i.test(source);
  const fetched = looksLikeLink ? await readPublicProfile(source) : "";
  if (looksLikeLink && !fetched && source.split(/\s+/).length < 4)
    return { error: "We couldn't read that page (Instagram often hides it). Paste your bio or a few of your captions instead, or describe what you sell in a few words." };

  const { askJSON } = await import("@/lib/ai");
  const r = await askJSON(
    z.object({ bio: z.string() }),
    "You write the short description on a small business's Knotfy page. It is read by buyers and by Google. Use only facts the seller gave; never invent prices, awards, years in business, guarantees, delivery promises or numbers.",
    `Business name: ${link.title}
${link.city ? `Location: ${link.city}\n` : ""}${link.category && link.category !== "other" ? `Category: ${categoryName(link.category)}\n` : ""}${link.photos.length ? `Products on their page: ${link.photos.map((p) => p.name).join(", ")}\n` : ""}
What the seller gave us:
${looksLikeLink ? `(from their public profile)\n${fetched || source}` : source}

Write the description: 2 or 3 short sentences, at most 270 characters. Start with the business name and exactly what they sell, mention their main products and location if known (these are the words buyers search on Google), and end with a natural line inviting buyers to order on WhatsApp. Warm and clear, no emojis, no hashtags, no exclamation marks, no quotation marks.`,
    { effort: "low", maxTokens: 300, name: "write_bio" },
  ).catch(() => null);
  const bio = r?.bio.replace(/\s+/g, " ").replace(/^["']|["']$/g, "").trim().slice(0, 280);
  return bio ? { bio } : { error: "The writer is busy. Try again in a moment." };
}
