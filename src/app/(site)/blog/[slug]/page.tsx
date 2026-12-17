import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AUTHOR, blocksOf, fmtPostDate, plain, postBySlug, POSTS, type Block } from "@/lib/blog";
import { BlogImage } from "@/components/marketing/blog-bits";
import { CopyBox } from "@/components/marketing/copy-box";
import { CTASection } from "@/components/marketing/sections";

type P = { params: Promise<{ slug: string }> };
const base = process.env.NEXT_PUBLIC_APP_URL ?? "";

export function generateStaticParams() { return POSTS.map((p) => ({ slug: p.slug })); }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = postBySlug((await params).slug);
  if (!p) return { title: "Not found" };
  const url = `${base}/blog/${p.slug}`, image = { url: `${url}/cover.jpg`, width: 1200, height: 675, alt: p.coverAlt };
  return {
    title: `${p.seoTitle ?? p.title} · Knotfy`, description: p.excerpt, alternates: { canonical: url }, authors: [{ name: AUTHOR.name }], robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: { title: p.title, description: p.excerpt, url, type: "article", publishedTime: p.date, modifiedTime: p.updated ?? p.date, authors: [AUTHOR.name], images: [image] },
    twitter: { card: "summary_large_image", title: p.title, description: p.excerpt, images: [image.url] },
  };
}

/** **bold** and [links](url) inside a line. */
function Rich({ s }: { s: string }) {
  return <>{s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((x, i) => {
    if (x.startsWith("**")) return <strong key={i} className="font-semibold text-ink">{x.slice(2, -2)}</strong>;
    const m = x.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!m) return x;
    const cls = "font-medium text-brand-ink underline decoration-brand/35 underline-offset-[3px] transition hover:decoration-brand";
    return m[2].startsWith("/") ? <Link key={i} href={m[2]} className={cls}>{m[1]}</Link> : <a key={i} href={m[2]} target="_blank" rel="noopener" className={cls}>{m[1]}</a>;
  })}</>;
}

function Render({ b, slug }: { b: Block; slug: string }) {
  switch (b.t) {
    case "h2": return <h2 id={b.id} className="mt-14 scroll-mt-28 text-balance text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[34px]">{b.text}</h2>;
    case "h3": return <h3 id={b.id} className="mt-9 scroll-mt-28 text-[21px] font-semibold leading-snug tracking-[-0.02em] text-ink sm:text-[23px]">{b.text}</h3>;
    case "ul": return <ul className="mt-5 list-disc space-y-2.5 pl-6 text-[18px] leading-[1.65] text-ink-2 marker:text-brand">{b.items.map((x) => <li key={x} className="pl-1"><Rich s={x} /></li>)}</ul>;
    case "ol": return <ol start={b.start} className="mt-5 list-decimal space-y-3 pl-6 text-[18px] leading-[1.65] text-ink-2 marker:font-semibold marker:text-brand-ink">{b.items.map((x) => <li key={x} className="pl-1.5"><Rich s={x} /></li>)}</ol>;
    case "img": return (
      <figure className="mt-9">
        <BlogImage slug={slug} name={b.name} alt={b.alt} sizes="(min-width:760px) 700px, 100vw" className="h-auto w-full rounded-[24px]" />
        <figcaption className="mt-3 text-[14.5px] leading-normal text-muted">{b.caption}</figcaption>
      </figure>
    );
    case "table": return (
      <div className="mt-7 overflow-x-auto rounded-[22px] shadow-[0_0_0_1px_rgba(0,0,0,.09)]" tabIndex={0} role="region" aria-label={b.head.join(", ")}>
        <table className="w-full border-collapse text-left text-[15px] leading-snug sm:text-[16px]">
          <thead><tr className="bg-[#f5f5f7]">{b.head.map((c, i) => <th key={i} scope="col" className={`px-3 py-3.5 font-semibold text-ink sm:px-5 ${i && b.head.length > 2 ? "text-right" : ""}`}>{c}</th>)}</tr></thead>
          <tbody>{b.rows.map((r, i) => <tr key={i} className="border-t border-line">{r.map((c, k) => <td key={k} className={`px-3 py-3.5 align-top text-ink-2 sm:px-5 ${k && b.head.length > 2 ? "text-right tabular-nums" : ""}`}><Rich s={c} /></td>)}</tr>)}</tbody>
        </table>
      </div>
    );
    case "copy": return <CopyBox title={b.title} text={b.text} />;
    case "faq": return null;
    default: return <p className="mt-5 text-[18px] leading-[1.7] text-ink-2"><Rich s={b.text} /></p>;
  }
}

export default async function PostPage({ params }: P) {
  const post = postBySlug((await params).slug);
  if (!post) notFound();
  const blocks = blocksOf(post.body);
  const faqs = blocks.filter((b) => b.t === "faq");
  const toc = blocks.flatMap((b) => (b.t === "h2" ? [b] : []));
  const more = [...POSTS.filter((p) => p.slug !== post.slug && p.tag === post.tag), ...POSTS.filter((p) => p.slug !== post.slug && p.tag !== post.tag)].slice(0, 3);
  const url = `${base}/blog/${post.slug}`;
  const publisher = { "@type": "Organization", name: "Knotfy", url: base, logo: { "@type": "ImageObject", url: `${base}/knotfy-mark.png` } };
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title, description: post.excerpt, image: [`${url}/cover.jpg`], datePublished: post.date, dateModified: post.updated ?? post.date, author: { "@type": "Person", name: AUTHOR.name, jobTitle: AUTHOR.role, url: `${base}/about` }, publisher, mainEntityOfPage: url, articleSection: post.tag, wordCount: post.body.split(/\s+/).length, inLanguage: "en" },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Blog", item: `${base}/blog` }, { "@type": "ListItem", position: 2, name: post.title, item: url }] },
    ...(faqs.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: plain(f.a) } })) }] : []),
  ];
  const share = `https://wa.me/?text=${encodeURIComponent(`${post.title}\n${url}`)}`;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article className="pb-20 pt-28 sm:pt-36">
        <header className="mx-auto max-w-[860px] px-5 text-center sm:px-8">
          <Link href="/blog" className="inline-flex min-h-11 items-center text-[15px] font-medium text-muted transition hover:text-ink">All guides</Link>
          <h1 className="mt-2 text-balance text-[38px] font-semibold leading-[1.05] tracking-[-0.042em] text-ink sm:text-[60px]">{post.title}</h1>
          <p className="mx-auto mt-5 max-w-[640px] text-[18px] leading-[1.5] text-muted sm:text-[20px]">{post.excerpt}</p>
          <p className="mt-5 text-[15px] text-muted"><span className="font-semibold text-ink">{AUTHOR.name}</span> · {post.updated ? `Updated ${fmtPostDate(post.updated)}` : fmtPostDate(post.date)} · {post.minutes} min read</p>
        </header>
        <div className="mx-auto mt-9 max-w-[1080px] px-4 sm:px-8"><BlogImage slug={post.slug} name="cover" alt={post.coverAlt} eager sizes="(min-width:1080px) 1016px, 100vw" className="aspect-video w-full rounded-[26px] object-cover sm:rounded-[36px]" /></div>
        <div className="mx-auto mt-10 max-w-[1080px] px-5 sm:px-8 lg:grid lg:grid-cols-[250px_minmax(0,700px)] lg:justify-between">
          <nav aria-label="In this guide" className="hidden lg:block">
            <div className="sticky top-28">
              <p className="text-[14px] font-semibold text-ink">In this guide</p>
              <ul className="mt-3 space-y-2.5">{toc.map((h) => <li key={h.id}><a href={`#${h.id}`} className="block text-[14.5px] leading-snug text-muted transition hover:text-ink">{h.text}</a></li>)}</ul>
              <a href={share} target="_blank" rel="noopener" className="mt-7 inline-flex min-h-11 items-center rounded-full bg-[#f5f5f7] px-5 text-[14.5px] font-semibold text-ink transition hover:bg-[#ececf0]">Share on WhatsApp</a>
            </div>
          </nav>
          <div className="mx-auto w-full max-w-[700px] [&>*:first-child]:mt-0">
            {blocks.map((b, i) => <Render key={i} b={b} slug={post.slug} />)}
            {faqs.length > 0 && (
              <section className="mt-14">
                <h2 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[34px]">Questions people ask</h2>
                <div className="mt-4 divide-y divide-line">{faqs.map((f) => <div key={f.q} className="py-6"><h3 className="text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink">{f.q}</h3><p className="mt-2 text-[17.5px] leading-[1.65] text-ink-2"><Rich s={f.a} /></p></div>)}</div>
              </section>
            )}
            <aside className="mt-8 rounded-[26px] bg-[#f5f5f7] p-6 sm:p-7">
              <p className="text-[17px] font-semibold text-ink">{AUTHOR.name}</p>
              <p className="mt-1.5 text-[16px] leading-relaxed text-ink-2">Tim is the founder of Knotfy. It gives people who sell on WhatsApp one page with their products, prices and terms, and shows them which post brought each chat. He builds it in Enugu, Nigeria.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a href={share} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-[15px] font-semibold text-white">Send this to a friend</a>
                <Link href="/about" className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-[15px] font-semibold text-ink">About Knotfy</Link>
              </div>
            </aside>
          </div>
        </div>
      </article>
      <section className="mx-auto max-w-[1080px] px-5 pb-20 sm:px-8">
        <h2 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">Keep reading</h2>
        <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-3">
          {more.map((p) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} className="group block">
              <div className="overflow-hidden rounded-[20px]"><BlogImage slug={p.slug} name="cover" alt="" sizes="(min-width:640px) 320px, 100vw" className="aspect-video w-full object-cover transition duration-700 group-hover:scale-[1.03]" /></div>
              <p className="mt-4 text-balance text-[18px] font-semibold leading-snug tracking-[-0.018em] text-ink">{p.title}</p>
              <p className="mt-1 text-[14.5px] text-muted">{p.minutes} min read</p>
            </Link>
          ))}
        </div>
      </section>
      <CTASection />
    </>
  );
}
