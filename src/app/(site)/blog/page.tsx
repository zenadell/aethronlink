import type { Metadata } from "next";
import Link from "next/link";
import { BlogImage } from "@/components/marketing/blog-bits";
import { PageHero } from "@/components/marketing/sections";
import { Reveal } from "@/components/motion";
import { POSTS } from "@/lib/blog";

const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
const description = "Honest, practical guides for people who buy and sell on WhatsApp, Instagram and TikTok: pricing, trust, refunds, tracking and staying safe.";
export const metadata: Metadata = {
  title: "Blog · Knotfy", description,
  alternates: { canonical: `${base}/blog`, types: { "application/rss+xml": `${base}/blog/rss.xml` } },
  openGraph: { title: "The Knotfy blog", description, type: "website", images: [{ url: `${base}/blog/${POSTS[0].slug}/cover.jpg`, width: 1200, height: 675 }] },
};

export default function BlogIndex() {
  const [lead, ...rest] = POSTS;
  return (
    <>
      <PageHero eyebrow="Blog" title={<><span className="block sm:inline">Sell better.</span> <span className="block sm:inline">Buy safer.</span></>} sub="Honest guides for people who do business from their phone. Real sums, real sources, and things you can copy today." />
      <section className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
        <Link href={`/blog/${lead.slug}`} className="group grid overflow-hidden rounded-[32px] bg-[#f5f5f7] lg:grid-cols-[1.25fr_1fr]">
          <div className="overflow-hidden"><BlogImage slug={lead.slug} name="cover" alt={lead.coverAlt} eager sizes="(min-width:1024px) 640px, 100vw" className="aspect-video h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" /></div>
          <div className="flex flex-col justify-center p-7 sm:p-10">
            <p className="text-[14px] font-semibold text-brand-ink">{lead.tag} · {lead.minutes} min read</p>
            <h2 className="mt-3 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink sm:text-[42px]">{lead.title}</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">{lead.excerpt}</p>
            <p className="mt-6 text-[15.5px] font-semibold text-ink">Read the guide</p>
          </div>
        </Link>
        <div className="mt-12 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((p, i) => (
            <Reveal key={p.slug} delay={(i % 3) * 60}>
              <Link href={`/blog/${p.slug}`} className="group block">
                <div className="overflow-hidden rounded-[24px]"><BlogImage slug={p.slug} name="cover" alt={p.coverAlt} sizes="(min-width:1024px) 370px, (min-width:640px) 50vw, 100vw" className="aspect-video w-full object-cover transition duration-700 group-hover:scale-[1.03]" /></div>
                <p className="mt-5 text-[14px] font-semibold text-brand-ink">{p.tag} · {p.minutes} min read</p>
                <h3 className="mt-2 text-balance text-[23px] font-semibold leading-[1.18] tracking-[-0.025em] text-ink">{p.title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-muted">{p.excerpt}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
