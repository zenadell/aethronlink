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
import { db } from "@/lib/db";
import { featureOn } from "@/lib/features";
import { albumParts, loadAlbum, showDay } from "@/lib/album";
import { parseTrade } from "@/lib/trade";
import { BeforeAfter } from "@/components/before-after";

/**
 * One product on Google (Business plan): "Leather tote bag · ₦25,000 · Amaka Bags". A buyer searching for the
 * product, not only the shop, lands here and orders on WhatsApp. Other plans fall back to the seller's page.
 * With project albums (switch `albums`) every plan gets this page for a photo that has an album: more photos, a short
 * video, before/after and the Site Diary (the job stage by stage).
 */
type P = { params: Promise<{ slug: string; id: string }> };

async function albumsLive(sellerRole: string) {
  if (sellerRole === "admin" || (await featureOn("albums"))) return true;
  const id = await getUserId(); // admins preview albums on any page before the switch goes on
  return !!id && (await db.user.findUnique({ where: { id }, select: { role: true } }))?.role === "admin";
}

async function load(slug: string, id: string) {
  const t = await getTrustPage(slug);
  if (!t) return null;
  const albums = await albumsLive(t.link.user.role);
  // Which photos have a page: named products on Business, and any photo with an album once albums are live.
  const hasPage = (x: (typeof t.items)[number]) => (!!x.name && googleProducts(t.link.user)) || (albums && x.album);
  const item = t.items.find((x) => x.id === id && hasPage(x));
  if (!item) return { t, item: null, hasPage };
  return { t, item, hasPage };
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug, id } = await params;
  const r = await load(slug, id);
  if (!r?.item) return { title: "Not found", robots: { index: false } };
  const { t, item } = r;
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const price = item.price != null ? ` · ${fmtMoney(item.price, t.link.user.currency)}` : "";
  const tr = parseTrade(t.link.trade).on;
  const where = item.place ? ` in ${item.place}` : t.link.city ? ` in ${t.link.city}` : "";
  const name = item.name || (tr ? `A project by ${t.link.title}` : t.link.title);
  const desc = tr
    ? `${item.story ? `${item.story.slice(0, 120).trim()}${item.story.length > 120 ? "…" : ""} ` : ""}${item.name ? `${item.name}${where}` : "Photos of the work"} by ${t.link.title}. Request a quote on WhatsApp.`
    : `${name}${price ? ` for${price.slice(2)}` : ""} from ${t.link.title}${where}. Order on WhatsApp in one tap.`;
  return {
    title: `${name}${price} · ${t.link.title}`, description: desc,
    robots: { index: t.link.listing !== "rejected", follow: true },
    alternates: { canonical: `${app}/p/${t.link.slug}/item/${item.id}` },
    openGraph: { title: `${name}${price}`, description: desc, images: [{ url: `${app}/api/photo/${item.id}` }], type: "website", siteName: t.link.title },
    twitter: { card: "summary_large_image", images: [`${app}/api/photo/${item.id}`] },
  };
}

export default async function ItemPage({ params }: P) {
  const { slug, id } = await params;
  const r = await load(slug, id);
  if (!r) notFound();
  if (!r.item) return notFound();
  const { t, item, hasPage } = r;
  const link = t.link;
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const url = `${app}/p/${link.slug}/item/${item.id}`;
  const owner = (await getUserId()) === link.userId;
  const price = item.price != null ? fmtMoney(item.price, link.user.currency) : null;
  const category = link.category && link.category !== "other" ? categoryName(link.category) : "";
  const others = t.items.filter((x) => x.id !== item.id && (x.name || hasPage(x))).slice(0, 4);
  const album = item.album ? albumParts(await loadAlbum(item.id)) : null;
  const tr = parseTrade(link.trade);
  const prop = !tr.on && link.category === "property", stay = !tr.on && link.category === "shortlets";
  const cta = tr.on ? "Request a quote" : prop ? "Book an inspection" : stay ? "Check availability" : "Order on WhatsApp";
  const by = tr.on ? "Done by" : prop ? "Listed by" : stay ? "Hosted by" : "Sold by";
  const label = "text-[12px] font-semibold uppercase tracking-[0.14em] text-black/45";
  const name = item.name || (tr.on ? "Project" : prop ? "Listing" : stay ? "Apartment" : "Product");

  const product = !tr.on && !!item.name;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      product && {
        "@type": "Product", "@id": `${url}#product`, name: item.name, image: [`${app}/api/photo/${item.id}`], url,
        description: item.story || `${item.name} from ${link.title}${link.city ? ` in ${link.city}` : ""}.`,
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
          { "@type": "ListItem", position: 2, name, item: url },
        ],
      },
    ].filter(Boolean),
  };
  const facts = [item.place || (tr.on ? "" : link.city), item.took].filter(Boolean);

  return (
    <main className="min-h-dvh bg-[#f6f6f4] text-[#111]">
      {owner && <OwnerBar compact />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="mx-auto w-full max-w-[560px] px-4 pb-28 pt-5">
        <div className="flex items-center justify-between gap-2">
          <Link href={`/p/${link.slug}`} className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
            <span aria-hidden>←</span> <span className="truncate">{link.title}</span>
          </Link>
          {owner && album && <Link href={`/dashboard/album/${item.id}`} className="shrink-0 rounded-full bg-[#111] px-3 py-1.5 text-[13px] font-medium text-white">Edit album</Link>}
        </div>
        <div className="mt-4 overflow-hidden rounded-[24px] bg-black/[.04]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/photo/${item.id}`} alt={`${name} from ${link.title}`} className="aspect-[4/5] w-full object-cover sm:aspect-[4/3]" />
        </div>
        <h1 className="mt-5 text-[26px] font-semibold leading-tight tracking-[-0.02em]">{name}</h1>
        {price && <p className="mt-1 text-[20px] font-medium text-[#0a9f5c]">{tr.on ? `From ${price}` : price}</p>}
        {facts.length > 0 && <p className="mt-1.5 text-[14.5px] text-black/70">{facts.join(" · ")}</p>}
        <p className="mt-2 text-[14px] text-black/55">
          {by} <Link href={`/p/${link.slug}`} className="font-medium text-black underline-offset-2 hover:underline">{link.title}</Link>
          {[tr.on ? tr.trade : category, tr.on ? "" : link.city].filter(Boolean).length ? ` · ${[tr.on ? tr.trade : category, tr.on ? "" : link.city].filter(Boolean).join(" · ")}` : ""}
        </p>
        {item.story && <p className="mt-4 whitespace-pre-line text-[15.5px] leading-relaxed text-black/80">{item.story}</p>}

        {album?.video && (
          <section className="mt-8">
            <h2 className={label}>{tr.on ? "Walk through the work" : "Watch"}</h2>
            <video src={`/api/album/${album.video.id}`} poster={`/api/album/${album.video.id}?poster`} controls muted playsInline preload="none" className="mt-3 aspect-video w-full rounded-[20px] bg-black object-contain" />
            {album.video.caption && <p className="mt-2 text-[14px] text-black/60">{album.video.caption}</p>}
          </section>
        )}

        {album?.slider && (
          <section className="mt-8">
            <h2 className={label}>Before and after</h2>
            <p className="mt-1 text-[13.5px] text-black/50">Drag the line to compare.</p>
            <div className="mt-3"><BeforeAfter before={`/api/album/${album.slider.before.id}`} after={`/api/album/${album.slider.after.id}`} alt={name} /></div>
          </section>
        )}

        {album && album.diary.length > 0 && (
          <section className="mt-8">
            <h2 className={label}>Site diary</h2>
            <p className="mt-1 text-[13.5px] text-black/50">The job, stage by stage.</p>
            <ol className="relative mt-4 space-y-6 border-l-2 border-black/10 pl-5">
              {album.diary.map((x, i) => (
                <li key={x.id} className="relative">
                  <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-[#f6f6f4] ${i === album.diary.length - 1 ? "bg-[#0a9f5c]" : "bg-black/35"}`} aria-hidden />
                  <p className="text-[12.5px] font-semibold text-black/50">{showDay(x.day)}</p>
                  {x.caption && <p className="mt-0.5 text-[15px] font-medium">{x.caption}</p>}
                  {x.kind === "video"
                    ? <video src={`/api/album/${x.id}`} poster={`/api/album/${x.id}?poster`} controls muted playsInline preload="none" className="mt-2 aspect-video w-full rounded-[16px] bg-black object-contain" />
                    : /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/album/${x.id}`} alt={x.caption || `${name}, ${showDay(x.day)}`} loading="lazy" className="mt-2 w-full rounded-[16px] object-cover sm:max-h-[380px]" />}
                </li>
              ))}
            </ol>
          </section>
        )}

        {album && album.photos.length > 0 && (
          <section className="mt-8">
            <h2 className={label}>Photos</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {album.photos.map((x, i) => (
                <a key={x.id} href={`/api/album/${x.id}`} target="_blank" className={`block overflow-hidden rounded-[16px] bg-black/[.04] ${i === 0 && album.photos.length % 2 === 1 ? "col-span-2" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/album/${x.id}`} alt={x.caption || name} loading="lazy" className={`w-full object-cover ${i === 0 && album.photos.length % 2 === 1 ? "aspect-[4/3]" : "aspect-square"}`} />
                  {x.caption && <p className="bg-white px-3 py-2 text-[13px] text-black/70">{x.caption}</p>}
                </a>
              ))}
            </div>
          </section>
        )}

        {others.length > 0 && (
          <section className="mt-10">
            <h2 className="text-[13px] font-medium text-black/50">More from {link.title}</h2>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {others.map((o) => (
                <Link key={o.id} href={hasPage(o) ? `/p/${link.slug}/item/${o.id}` : `/p/${link.slug}`} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photo/${o.id}`} alt={o.name} loading="lazy" className="aspect-[4/5] w-full rounded-[16px] object-cover" />
                  {o.name && <p className="mt-1.5 truncate text-[13px] font-medium">{o.name}</p>}
                  {o.price != null && <p className="text-[12.5px] text-black/50">{fmtMoney(o.price, link.user.currency)}</p>}
                </Link>
              ))}
            </div>
          </section>
        )}

        <p className="mt-10 flex items-center justify-center gap-1.5 text-[12px] text-black/40"><Mark size={14} /> Page by Knotfy</p>
      </div>
      <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-[#f6f6f4] via-[#f6f6f4]/95 to-transparent px-4 pb-5 pt-6">
        <a href={`/${link.slug}/page?direct=1`} className="mx-auto flex h-13 w-full max-w-[560px] items-center justify-center gap-2 rounded-full bg-[#0a9f5c] py-3.5 text-[15px] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(10,159,92,.6)]">
          {cta}
        </a>
      </div>
    </main>
  );
}
