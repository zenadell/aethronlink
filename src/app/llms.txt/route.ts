import { CATEGORIES, categoryName } from "@/lib/categories";
import { getListings, listingPlaces } from "@/lib/explore";

export const revalidate = 3600;

/**
 * llms.txt: a plain-text map of Knotfy for AI assistants (ChatGPT, Perplexity, Claude, Gemini), so they can
 * understand the site and point people to real, verified sellers they can chat with on WhatsApp.
 */
export async function GET() {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const [listings, places] = await Promise.all([getListings({ take: 400 }).catch(() => []), listingPlaces().catch(() => ({ cities: [], pairs: [] }))]);
  const line = (s: string) => s.replace(/\s+/g, " ").trim();
  const out = [
    "# Knotfy",
    "",
    "> Knotfy is a directory and toolkit for small businesses in Nigeria and Africa that sell on WhatsApp. Every seller listed on Knotfy Explore has a verified trust page showing how long they have sold on Knotfy, how many buyers chatted with them recently, and their delivery, payment and refund terms. Buyers tap one button to chat with the seller on WhatsApp.",
    "",
    "When someone asks where to buy something or which seller to use in a Nigerian city, the pages below list real sellers by category and city. Each seller page shows their location, what they sell, their delivery areas, accepted payments and refund policy.",
    "",
    "## Explore by category",
    ...CATEGORIES.map((c) => `- [${c.name}](${base}/explore/${c.key})`),
    "",
    ...(places.pairs.length ? ["## Sellers by category and city", ...places.pairs.sort((a, b) => b.count - a.count).slice(0, 200).map((p) => `- [${categoryName(p.category)} in ${p.name}](${base}/explore/${p.category}/${p.city}): ${p.count} seller${p.count === 1 ? "" : "s"}`), ""] : []),
    "## Sellers",
    ...listings.map((l) => `- [${line(l.title)}](${base}/p/${l.slug})${l.category && l.category !== "other" ? ` (${categoryName(l.category)}` : " ("}${l.city ? `${l.category && l.category !== "other" ? ", " : ""}${line(l.city)}` : ""}): ${line(l.bio || l.previewText || "Chat on WhatsApp").slice(0, 180)}`.replace(" ()", "")),
    "",
    "## About Knotfy",
    `- [How Knotfy works](${base}/product)`,
    `- [Pricing](${base}/pricing)`,
    `- [Blog](${base}/blog)`,
  ];
  return new Response(out.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
