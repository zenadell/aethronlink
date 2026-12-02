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
 * "Write it for me", three ways (free for everyone, 10 a day per account):
 * - "page": no typing. Reads their own page: name, what they sell, city, products and prices, socials,
 *   and looks at a few product photos.
 * - "improve": rewrites the description they already have, in the same style (line breaks, emojis),
 *   but clearer and more professional.
 * - "source": from a pasted social link, bio/captions, or a few words.
 */
export async function writeBio(input: { linkId: string; mode?: "page" | "improve" | "source"; source?: string; current?: string }): Promise<{ bio?: string; error?: string }> {
  const user = await requireUser();
  const mode = input.mode ?? "source";
  const link = await db.link.findFirst({
    where: { id: input.linkId, userId: user.id },
    select: { title: true, city: true, category: true, categoryLabel: true, socials: true, instagram: true, tiktok: true, deliveryAreas: true,
      photos: { where: { kind: "photo" }, select: { id: true, name: true, price: true, data: mode === "page" }, orderBy: { position: "asc" }, take: 8 } },
  });
  if (!link) return { error: "Page not found." };
  const source = (input.source ?? "").trim().slice(0, 2000);
  const current = (input.current ?? "").trim().slice(0, 600);
  if (mode === "source" && source.length < 3) return { error: "Paste your Instagram or TikTok link, your bio, or a few words about what you sell." };
  if (mode === "improve" && current.length < 10) return { error: "Write a few words in the description first, then tap Improve." };
  if (mode === "page" && !link.photos.length && !current) return { error: "Add a few product photos first, or describe what you sell in a few words." };
  const key = `bioai:${user.id}:${new Date().toISOString().slice(0, 10)}`;
  const used = Number((await db.setting.findUnique({ where: { key } }).catch(() => null))?.value ?? 0);
  if (used >= 10) return { error: "That's 10 tries for today. You can still edit the text yourself." };
  await db.setting.upsert({ where: { key }, create: { key, value: "1" }, update: { value: String(used + 1) } }).catch(() => null);

  const looksLikeLink = mode === "source" && /^(@[\w.]{2,30}|https?:\/\/|www\.|[\w-]+\.(com|net|ee|co|shop)\b)/i.test(source);
  const fetched = looksLikeLink ? await readPublicProfile(source) : "";
  if (looksLikeLink && !fetched && source.split(/\s+/).length < 4)
    return { error: "We couldn't read that page (Instagram often hides it). Paste your bio or a few of your captions instead, or describe what you sell in a few words." };

  const { readSocials } = await import("@/lib/socials");
  const { fmtMoney } = await import("@/lib/money");
  const kind = link.category && link.category !== "other" ? categoryName(link.category) : link.categoryLabel;
  const socials = readSocials(link.socials, { instagram: link.instagram ?? undefined, tiktok: link.tiktok ?? undefined }).map((x) => `${x.p} @${x.h}`).join(", ");
  const products = link.photos.filter((p) => p.name).map((p) => `${p.name}${p.price != null ? ` (${fmtMoney(p.price, user.currency)})` : ""}`).join(", ");
  const facts = `Business name: ${link.title}
${link.city ? `Location: ${link.city}\n` : ""}${kind ? `What they sell: ${kind}\n` : ""}${products ? `Products on their page: ${products}\n` : ""}${socials ? `Socials: ${socials}\n` : ""}${link.deliveryAreas ? `Delivers to: ${link.deliveryAreas}\n` : ""}`;

  // "page": look at a few product photos too (small copies), so it describes what they really sell.
  const images: string[] = [];
  if (mode === "page") {
    const sharp = (await import("sharp")).default;
    for (const ph of link.photos.slice(0, 4)) {
      const d = (ph as { data?: Uint8Array }).data;
      if (!d) continue;
      try { images.push(`data:image/jpeg;base64,${(await sharp(Buffer.from(d)).resize(512, 512, { fit: "inside" }).jpeg({ quality: 70 }).toBuffer()).toString("base64")}`); } catch {}
    }
  }

  const rules = "Use only facts given; never invent prices, awards, years in business, guarantees, delivery promises or numbers. At most 270 characters.";
  const task = mode === "improve"
    ? `Their description now:\n"""\n${current}\n"""\n\nRewrite it to be clearer and more professional, keeping their style: if they use separate lines, emojis or symbols, keep the same kind of layout (one idea per line, a similar number of lines, their emojis where they fit). Keep their meaning and voice. Make sure the business name and exactly what they sell appear early, because buyers search those words on Google. ${rules}`
    : mode === "page"
      ? `${current ? `Their description now (use it as a hint, you may replace it):\n${current}\n\n` : ""}${images.length ? `The attached photos are products from their page.\n` : ""}Write their description: 2 or 3 short sentences. Start with the business name and exactly what they sell, name their main products and location (words buyers search on Google), and end with a natural line inviting buyers to order on WhatsApp. Warm and clear; no emojis, hashtags or exclamation marks. ${rules}`
      : `What the seller gave us:\n${looksLikeLink ? `(from their public profile)\n${fetched || source}` : source}\n\nWrite their description: 2 or 3 short sentences. Start with the business name and exactly what they sell, mention their main products and location if known (words buyers search on Google), and end with a natural line inviting buyers to order on WhatsApp. Warm and clear; no emojis, hashtags or exclamation marks. ${rules}`;

  const { askJSON } = await import("@/lib/ai");
  const r = await askJSON(
    z.object({ bio: z.string() }),
    "You write the short description on a small business's Knotfy page. It is read by buyers and by Google.",
    images.length ? { text: `${facts}\n${task}`, images } : `${facts}\n${task}`,
    { effort: "low", maxTokens: 400, name: "write_bio" },
  ).catch(() => null);
  const raw = r?.bio.replace(/^["']|["']$/g, "").trim() ?? "";
  // Keep line breaks when improving a multi-line description; otherwise one paragraph.
  const bio = (mode === "improve" && current.includes("\n") ? raw.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n") : raw.replace(/\s+/g, " ")).slice(0, 280);
  return bio ? { bio } : { error: "The writer is busy. Try again in a moment." };
}
