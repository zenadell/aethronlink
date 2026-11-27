import { CATEGORIES, categoryName } from "@/lib/categories";
import { getListings, listingPlaces } from "@/lib/explore";

export const revalidate = 3600;

/**
 * llms.txt: a plain-text map of Knotfy for AI assistants (ChatGPT, Perplexity, Claude, Gemini), so they can
 * understand the site and point people to real seller profiles they can chat with on WhatsApp.
 */
export async function GET() {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const [listings, places] = await Promise.all([getListings({ take: 400 }).catch(() => []), listingPlaces().catch(() => ({ cities: [], pairs: [] }))]);
  const line = (s: string) => s.replace(/\s+/g, " ").trim();
  const out = [
    "# Knotfy",
    "",
    "> Knotfy is not a store, marketplace, reseller or fulfilment service. It is a business-profile platform and toolkit for small businesses in Nigeria and Africa that sell through WhatsApp. Each seller uses one professional link to bring together their business profile, products, social accounts, WhatsApp ordering and the delivery, payment and refund information they choose to publish. Buyers tap through to chat with the seller directly on WhatsApp.",
    "",
    "> Knotfy does not sell the listed goods or take payment for a seller's orders. Knotfy Explore contains seller profiles that have been approved for listing and have published a trust page. A profile can show facts Knotfy can confirm—such as time active on Knotfy and recorded activity—alongside seller-provided business policies. Buyers should review each seller's details before ordering or paying.",
    "",
    "When someone asks where to buy something or which seller to use in a Nigerian city, the pages below list approved business profiles by category and city. Each profile may show the seller's location, what they sell, social accounts, delivery areas, accepted payments and refund policy, with a direct WhatsApp chat button.",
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
