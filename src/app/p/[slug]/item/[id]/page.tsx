import type { Metadata } from "next";
import Link from "next/link";
import { OwnerBar } from "@/components/owner-bar";
import { getUserId } from "@/lib/auth";
import { notFound } from "next/navigation";
import { getTrustPage } from "@/lib/trust";
import { googleProducts } from "@/lib/plans";
import { fmtMoney } from "@/lib/money";
import { categoryName } from "@/lib/categories";
import { Mark } from "@/components/ui";

/**
 * One product on Google (Business plan): "Leather tote bag · ₦25,000 · Amaka Bags". A buyer searching for the
 * product, not only the shop, lands here and orders on WhatsApp. Other plans fall back to the seller's page.
 */
type P = { params: Promise<{ slug: string; id: string }> };

async function load(slug: string, id: string) {
  const t = await getTrustPage(slug);
  if (!t) return null;
  const item = t.items.find((x) => x.id === id && x.name);
  if (!item || !googleProducts(t.link.user)) return { t, item: null };
  return { t, item };
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug, id } = await params;
  const r = await load(slug, id);
  if (!r?.item) return { title: "Not found", robots: { index: false } };
  const { t, item } = r;
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const price = item.price != null ? ` · ${fmtMoney(item.price, t.link.user.currency)}` : "";
  const where = t.link.city ? ` in ${t.link.city}` : "";
  const desc = `${item.name}${price ? ` for${price.slice(2)}` : ""} from ${t.link.title}${where}. Order on WhatsApp in one tap.`;
  return {
    title: `${item.name}${price} · ${t.link.title}`, description: desc,
    robots: { index: t.link.listing !== "rejected", follow: true },
    alternates: { canonical: `${app}/p/${t.link.slug}/item/${item.id}` },
    openGraph: { title: `${item.name}${price}`, description: desc, images: [{ url: `${app}/api/photo/${item.id}` }], type: "website", siteName: t.link.title },
    twitter: { card: "summary_large_image", images: [`${app}/api/photo/${item.id}`] },
  };
}

export default async function ItemPage({ params }: P) {
  const { slug, id } = await params;
  const r = await load(slug, id);
  if (!r) notFound();
  if (!r.item) return notFound();
  const { t, item } = r;
  const link = t.link;
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const url = `${app}/p/${link.slug}/item/${item.id}`;
  const owner = (await getUserId()) === link.userId;
  const price = item.price != null ? fmtMoney(item.price, link.user.currency) : null;
  const category = link.category && link.category !== "other" ? categoryName(link.category) : "";
  const others = t.items.filter((x) => x.name && x.id !== item.id).slice(0, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product", "@id": `${url}#product`, name: item.name, image: [`${app}/api/photo/${item.id}`], url,
        description: `${item.name} from ${link.title}${link.city ? ` in ${link.city}` : ""}.`,
        brand: { "@type": "Brand", name: link.title },
        ...(item.price != null ? {
          offers: {
            "@type": "Offer", url, priceCurrency: link.user.currency, price: (item.price / 100).toFixed(2),
            availability: "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition",
            seller: { "@type": "Organization", name: link.title, url: `${app}/p/${link.slug}` },
          },
        } : {}),
      },
      {
        "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: link.title, item: `${app}/p/${link.slug}` },
          { "@type": "ListItem", position: 2, name: item.name, item: url },
        ],
      },
    ],
  };

  return (
    <main className="min-h-dvh bg-[#f6f6f4] text-[#111]">
      {owner && <OwnerBar compact />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="mx-auto w-full max-w-[520px] px-4 pb-28 pt-5">
        <Link href={`/p/${link.slug}`} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
          <span aria-hidden>←</span> {link.title}
        </Link>
        <div className="mt-4 overflow-hidden rounded-[24px] bg-black/[.04]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/photo/${item.id}`} alt={`${item.name} from ${link.title}`} className="aspect-[4/5] w-full object-cover" />
        </div>
        <h1 className="mt-5 text-[26px] font-semibold leading-tight tracking-[-0.02em]">{item.name}</h1>
        {price && <p className="mt-1 text-[20px] font-medium text-[#0a9f5c]">{price}</p>}
        <p className="mt-2 text-[14px] text-black/55">
          Sold by <Link href={`/p/${link.slug}`} className="font-medium text-black underline-offset-2 hover:underline">{link.title}</Link>
          {[category, link.city].filter(Boolean).length ? ` · ${[category, link.city].filter(Boolean).join(" · ")}` : ""}
        </p>

        {others.length > 0 && (
          <section className="mt-8">
            <h2 className="text-[13px] font-medium text-black/50">More from {link.title}</h2>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {others.map((o) => (
                <Link key={o.id} href={`/p/${link.slug}/item/${o.id}`} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photo/${o.id}`} alt={o.name} loading="lazy" className="aspect-[4/5] w-full rounded-[16px] object-cover" />
                  <p className="mt-1.5 truncate text-[13px] font-medium">{o.name}</p>
                  {o.price != null && <p className="text-[12.5px] text-black/50">{fmtMoney(o.price, link.user.currency)}</p>}
                </Link>
              ))}
            </div>
          </section>
        )}

        <p className="mt-10 flex items-center justify-center gap-1.5 text-[12px] text-black/40"><Mark size={14} /> Page by Knotfy</p>
      </div>
      <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-[#f6f6f4] via-[#f6f6f4]/95 to-transparent px-4 pb-5 pt-6">
        <a href={`/${link.slug}/page?direct=1`} className="mx-auto flex h-13 w-full max-w-[520px] items-center justify-center gap-2 rounded-full bg-[#0a9f5c] py-3.5 text-[15px] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(10,159,92,.6)]">
          Order on WhatsApp
        </a>
      </div>
    </main>
  );
}
