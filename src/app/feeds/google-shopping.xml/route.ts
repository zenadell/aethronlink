import { db } from "@/lib/db";
import { googleProducts } from "@/lib/plans";

/**
 * Google Merchant Center product feed (free Shopping listings). Business sellers' named products with a price.
 * Add once in Merchant Center as a scheduled fetch of https://knotfy.com/feeds/google-shopping.xml.
 */
export const dynamic = "force-dynamic";

const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
  const links = await db.link.findMany({
    where: { status: "active", listing: { not: "rejected" }, user: { suspendedAt: null }, photos: { some: { kind: "photo", name: { not: "" }, price: { not: null } } } },
    select: {
      slug: true, title: true, city: true,
      user: { select: { plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, tier: true, currency: true } },
      photos: { where: { kind: "photo", name: { not: "" }, price: { not: null } }, select: { id: true, name: true, price: true }, orderBy: { position: "asc" } },
    },
    take: 5000,
  });
  const items = links.filter((l) => googleProducts(l.user)).flatMap((l) =>
    l.photos.map((p) => `<item>
<g:id>${p.id}</g:id>
<g:title>${x(p.name)}</g:title>
<g:description>${x(`${p.name} from ${l.title}${l.city ? ` in ${l.city}` : ""}. Order on WhatsApp.`)}</g:description>
<g:link>${base}/p/${l.slug}/item/${p.id}</g:link>
<g:image_link>${base}/api/photo/${p.id}</g:image_link>
<g:availability>in_stock</g:availability>
<g:price>${((p.price ?? 0) / 100).toFixed(2)} ${l.user.currency}</g:price>
<g:brand>${x(l.title)}</g:brand>
<g:condition>new</g:condition>
<g:identifier_exists>no</g:identifier_exists>
</item>`));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Knotfy sellers</title>
<link>${base}</link>
<description>Products from Knotfy Business sellers</description>
${items.join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=900" } });
}
