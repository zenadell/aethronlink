import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtPostDate, postBySlug, POSTS, type Block } from "@/lib/blog";
import { CTASection } from "@/components/marketing/sections";

type P = { params: Promise<{ slug: string }> };

export function generateStaticParams() { return POSTS.map((p) => ({ slug: p.slug })); }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = postBySlug((await params).slug);
  if (!p) return { title: "Not found" };
  return { title: `${p.title} · Knotfy`, description: p.excerpt, openGraph: { title: p.title, description: p.excerpt, type: "article", publishedTime: p.date } };
}

function Render({ b }: { b: Block }) {
  if ("h" in b) return <h2 className="mt-10 text-[24px] font-semibold tracking-[-0.025em] text-ink sm:text-[28px]">{b.h}</h2>;
  if ("list" in b) return <ul className="mt-4 space-y-2 pl-5 text-[17.5px] leading-[1.65] text-ink-2 [list-style:disc]">{b.list.map((x) => <li key={x}>{x}</li>)}</ul>;
  if ("tip" in b) return <p className="mt-8 rounded-[18px] bg-[#effaf4] px-5 py-4 text-[16px] leading-relaxed text-[#05663a]">{b.tip}</p>;
  return <p className="mt-4 text-[17.5px] leading-[1.7] text-ink-2">{b.p}</p>;
}

export default async function PostPage({ params }: P) {
  const post = postBySlug((await params).slug);
  if (!post) notFound();
  const more = POSTS.filter((p) => p.slug !== post.slug).slice(0, 2);
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const jsonLd = { "@context": "https://schema.org", "@type": "Article", headline: post.title, description: post.excerpt, datePublished: post.date, author: { "@type": "Organization", name: "Knotfy" }, publisher: { "@type": "Organization", name: "Knotfy" }, mainEntityOfPage: `${app}/blog/${post.slug}` };
  return (
    <>
      <article className="mx-auto max-w-[700px] px-5 pb-20 pt-36 sm:px-8 sm:pt-44">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <Link href="/blog" className="text-[14px] text-muted transition hover:text-ink">← All guides</Link>
        <p className="mt-6 text-[13px] font-semibold text-brand">{post.tag} · {post.minutes} min read</p>
        <h1 className="mt-3 text-[38px] font-semibold leading-[1.06] tracking-[-0.04em] text-ink sm:text-[52px]">{post.title}</h1>
        <p className="mt-4 text-[14px] text-muted">By the Knotfy team · {fmtPostDate(post.date)}</p>
        <div className="mt-6">{post.body.map((b, i) => <Render key={i} b={b} />)}</div>
      </article>
      <section className="mx-auto max-w-[700px] px-5 pb-16 sm:px-8">
        <p className="text-[13px] font-semibold text-muted">Keep reading</p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {more.map((p) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} className="rounded-[18px] bg-[#f5f5f7] p-5 transition hover:bg-[#efefec]">
              <p className="text-[16px] font-semibold leading-snug tracking-[-0.015em] text-ink">{p.title}</p>
              <p className="mt-1 text-[12.5px] text-muted">{p.minutes} min read</p>
            </Link>
          ))}
        </div>
      </section>
      <CTASection />
    </>
  );
}
