import Link from "next/link";
import { PageHero } from "@/components/marketing/sections";
import { Reveal } from "@/components/motion";
import { fmtPostDate, POSTS } from "@/lib/blog";

export const metadata = { title: "Blog · Knotfy", description: "Practical guides for people who sell on WhatsApp, Instagram and TikTok." };

export default function BlogIndex() {
  const [lead, ...rest] = POSTS;
  return (
    <>
      <PageHero eyebrow="Blog" title="Guides for people who sell on WhatsApp." sub="Short, practical guides to help you sell more on WhatsApp." />
      <section className="mx-auto max-w-[1080px] px-4 pb-24 sm:px-8">
        <Reveal>
          <Link href={`/blog/${lead.slug}`} className="card-hover group block rounded-[28px] bg-[#f5f5f7] p-7 sm:p-10">
            <p className="text-[13px] font-semibold text-brand">{lead.tag} · {lead.minutes} min read</p>
            <h2 className="mt-3 max-w-3xl text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[42px]">{lead.title}</h2>
            <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">{lead.excerpt}</p>
            <p className="mt-6 text-[14.5px] font-semibold text-ink">Read the guide <span className="inline-block transition group-hover:translate-x-1">→</span></p>
          </Link>
        </Reveal>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {rest.map((p, i) => (
            <Reveal key={p.slug} delay={i * 60}>
              <Link href={`/blog/${p.slug}`} className="card-hover group flex h-full flex-col rounded-[24px] bg-white p-7 shadow-[0_0_0_1px_rgba(0,0,0,.07)]">
                <p className="text-[12.5px] font-semibold text-brand">{p.tag} · {p.minutes} min read</p>
                <h3 className="mt-2 text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink">{p.title}</h3>
                <p className="mt-2 flex-1 text-[15px] leading-relaxed text-muted">{p.excerpt}</p>
                <p className="mt-5 text-[12.5px] text-faint">{fmtPostDate(p.date)}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
