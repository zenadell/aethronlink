import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTrustPage, duration, maskPhone } from "@/lib/trust";
import { formatPhone } from "@/lib/phone";
import { Logo, Mark } from "@/components/ui";
import { PLATFORMS, readSocials } from "@/lib/socials";
import { SocialIcon } from "@/components/social-icon";
import { categoryName } from "@/lib/categories";
import { iconUrl, previewAssets } from "@/lib/preview";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ via?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await getTrustPage((await params).slug);
  if (!t) return { title: "Not found" };
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const desc = t.link.bio || `Chat with ${t.link.title} on WhatsApp. Delivery, payment and refund terms up front.`;
  const assets = await previewAssets(t.link.id);
  const image = { url: `${app}/api/preview/${t.link.id}?v=${assets.v}`, width: 1200, height: 630, alt: t.link.title };
  const icon = iconUrl(app, assets);
  const title = t.link.previewTitle || t.link.title;
  return {
    title: `${t.link.title}${t.link.city ? ` · ${t.link.city}` : ""}`, description: desc,
    robots: { index: t.link.listing === "approved", follow: true }, alternates: { canonical: `${app}/p/${t.link.slug}` },
    openGraph: { title, description: t.link.previewText || desc, images: [image], type: "website", siteName: t.link.title },
    twitter: { card: "summary_large_image", images: [image.url] },
    ...(icon ? { icons: { icon, apple: icon } } : {}),
  };
}

function Fact({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#e9f9ef] text-[#05663a]">{icon}</span>
      <span className="text-[14px] leading-snug text-ink-2">{children}</span>
    </li>
  );
}

const I = (d: string) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

export default async function ProfilePage({ params, searchParams }: P) {
  const { slug } = await params;
  const via = ((await searchParams).via ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
  const t = await getTrustPage(slug);
  if (!t) notFound();
  const { link, sales90, chats30, logo, photos } = t;
  const phone = formatPhone(link.useBackup && link.backupPhone ? link.backupPhone : link.primaryPhone);
  const socials = readSocials(link.socials, { instagram: link.instagram, tiktok: link.tiktok });
  const policies = [
    ["Delivery time", link.deliveryTime],
    ["Delivers to", link.deliveryAreas],
    ["Payment", link.paymentMethods],
    ["Refunds & returns", link.refundPolicy],
  ].filter(([, v]) => v.trim());
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const cover = photos[0] ? `/api/photo/${photos[0]}` : t.hasImage ? `/api/preview/${link.id}?v=${(link.previewAt ?? link.updatedAt).getTime().toString(36)}` : null;
  const category = link.category && link.category !== "other" ? categoryName(link.category) : "";
  const join = `/signup?src=profile&from=${encodeURIComponent(link.slug)}`;
  const chatHref = via ? `/${link.slug}/${via}?direct=1` : `/${link.slug}/page?direct=1`;

  // Structured data Google, Bing and AI assistants read: the business, its terms as Q&A, and where it sits on Knotfy.
  const pageUrl = `${app}/p/${link.slug}`;
  const city = link.city.split(",").pop()?.trim() ?? "";
  const faq = [
    [`How do I order from ${link.title}?`, `Tap "Chat on WhatsApp" on ${pageUrl.replace(/^https?:\/\//, "")} to message ${link.title} directly on WhatsApp.`],
    link.deliveryAreas && [`Where does ${link.title} deliver?`, link.deliveryAreas],
    link.deliveryTime && [`How long does delivery take?`, link.deliveryTime],
    link.paymentMethods && [`How can I pay ${link.title}?`, link.paymentMethods],
    link.refundPolicy && [`What is ${link.title}'s refund policy?`, link.refundPolicy],
  ].filter(Boolean) as [string, string][];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "LocalBusiness", "@id": `${pageUrl}#business`, name: link.title, description: link.bio || undefined, url: pageUrl,
        image: [logo ? `${app}/api/photo/${logo}` : `${app}/api/preview/${link.id}`, ...photos.slice(0, 5).map((id) => `${app}/api/photo/${id}`)],
        address: link.city ? { "@type": "PostalAddress", addressLocality: link.city, addressCountry: "NG" } : undefined,
        areaServed: link.deliveryAreas || city || undefined,
        paymentAccepted: link.paymentMethods || undefined,
        knowsAbout: category || undefined,
        sameAs: socials.map((x) => PLATFORMS[x.p].url(x.h)),
        potentialAction: { "@type": "CommunicateAction", name: "Chat on WhatsApp", target: `${app}/${link.slug}/page` },
      },
      faq.length > 0 && { "@type": "FAQPage", "@id": `${pageUrl}#faq`, mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      {
        "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "Knotfy Explore", item: `${app}/explore` },
          ...(link.category && link.category !== "other" ? [{ "@type": "ListItem", position: 2, name: category, item: `${app}/explore/${link.category}` }] : []),
          { "@type": "ListItem", position: link.category && link.category !== "other" ? 3 : 2, name: link.title, item: pageUrl },
        ],
      },
    ].filter(Boolean),
  };
  const stats = [
    chats30 > 0 && { v: chats30.toLocaleString(), l: chats30 === 1 ? "buyer chatted this month" : "buyers chatted this month" },
    sales90 >= 3 && { v: sales90.toLocaleString(), l: "sales in 90 days" },
    { v: duration(link.user.createdAt), l: "on Knotfy" },
  ].filter(Boolean) as { v: string; l: string }[];

  return (
    <div className="min-h-dvh bg-[#f7f7f5] pb-36">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {/* Knotfy bar: who made this page, and a way in for buyers who sell too */}
      <div className="sticky top-0 z-30 px-3 pt-3">
        <div className="mx-auto flex h-12 max-w-[480px] items-center justify-between rounded-full bg-white/80 pl-3.5 pr-1.5 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_10px_30px_-18px_rgba(17,24,20,.35)] backdrop-blur-xl">
          <Link href={`/?src=profile&from=${link.slug}`} aria-label="Knotfy home" className="flex items-center gap-2">
            <Logo size={22} />
            <span className="hidden text-[12px] text-muted min-[380px]:inline">· WhatsApp pages</span>
          </Link>
          <Link href={join} className="flex h-9 items-center gap-1.5 rounded-full bg-[#06140c] px-4 text-[13px] font-semibold text-white transition hover:bg-black active:scale-[.97]">
            Join Knotfy
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
        </div>
      </div>
      <main className="mx-auto max-w-[480px] px-4 pt-3">
        {/* Header card */}
        <section className="overflow-hidden rounded-[28px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.06),0_20px_50px_-30px_rgba(17,24,20,.35)]">
          <div className="relative h-40 overflow-hidden bg-[#eeeeea] sm:h-48">
            {cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={cover} alt="" className="h-full w-full object-cover" />}
            {cover && <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/25 to-transparent" />}
          </div>
          <div className="px-5 pb-6 text-center">
            <div className="relative z-10 mx-auto -mt-11 h-[88px] w-[88px] overflow-hidden rounded-full border-4 border-white bg-[#0f2a1e] shadow-[0_10px_24px_-10px_rgba(0,0,0,.45)]">
              {logo
                ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/photo/${logo}`} alt={`${link.title} logo`} className="h-full w-full object-cover" />
                : <span className="grid h-full w-full place-items-center text-[34px] font-semibold text-white">{link.title.charAt(0).toUpperCase()}</span>}
            </div>
            <h1 className="mt-3 text-[25px] font-semibold leading-tight tracking-[-0.03em] text-ink">{link.title}</h1>
            {(category || link.city) && <p className="mt-1 text-[13.5px] text-muted">{[category, link.city].filter(Boolean).join(" · ")}</p>}
            {link.bio && <p className="mx-auto mt-3 max-w-[360px] whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{link.bio}</p>}
            {stats.length > 0 && (
              <div className={`mt-5 grid divide-x divide-black/[.06] rounded-[18px] bg-[#fafaf8] py-3 shadow-[inset_0_0_0_1px_rgba(0,0,0,.04)] ${stats.length === 3 ? "grid-cols-3" : stats.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
                {stats.map((x) => (
                  <div key={x.l} className="px-2">
                    <p className="text-[17px] font-semibold tracking-[-0.02em] tabular text-ink">{x.v}</p>
                    <p className="mt-0.5 text-[11.5px] leading-tight text-muted">{x.l}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Socials */}
        {socials.length > 0 && (
          <section className="mt-3 space-y-2">
            {socials.map((x) => (
              <a key={`${x.p}:${x.h}`} href={PLATFORMS[x.p].url(x.h)} target="_blank" rel="noopener nofollow" className="flex items-center gap-3.5 rounded-[18px] bg-white px-3.5 py-3 shadow-[0_0_0_1px_rgba(17,24,20,.06)] transition hover:shadow-[0_0_0_1px_rgba(17,24,20,.14)] active:scale-[.99]">
                <SocialIcon p={x.p} size={38} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-medium text-ink">{PLATFORMS[x.p].name}</span>
                  <span className="block truncate text-[13px] text-muted">{PLATFORMS[x.p].show(x.h)}</span>
                </span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted" aria-hidden><path d="M7 17 17 7M9 7h8v8" /></svg>
              </a>
            ))}
          </section>
        )}

        {/* Gallery */}
        {photos.length > 0 && (
          <section className="mt-5">
            <h2 className="px-1 text-[13px] font-medium text-muted">From {link.title}</h2>
            <div className="-mx-4 mt-2 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              {photos.map((id) => (
                <div key={id} className="aspect-[4/5] w-[62%] shrink-0 snap-start overflow-hidden rounded-[20px] bg-black/[.04] sm:w-[46%]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photo/${id}`} alt="" loading="lazy" className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* What we can confirm */}
        <section className="mt-5 rounded-[24px] bg-white px-5 py-2 shadow-[0_0_0_1px_rgba(17,24,20,.06)]">
          <h2 className="pt-3 text-[13px] font-medium text-muted">What Knotfy can confirm</h2>
          <ul className="divide-y divide-black/[.05]">
            <Fact icon={I("M12 8v4l2.5 2.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z")}>Selling with Knotfy for <b className="font-medium text-ink">{duration(link.user.createdAt)}</b></Fact>
            <Fact icon={I("M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2")}>
              Same WhatsApp number for <b className="font-medium text-ink">{duration(link.phoneSince)}</b>
              <span className="mt-0.5 block font-mono text-[12.5px] text-muted">{maskPhone(phone)}</span>
            </Fact>
            {sales90 >= 3 && <Fact icon={I("M5 12.5l4.5 4.5L19 7.5")}><b className="font-medium text-ink">{sales90.toLocaleString()} sales</b> recorded in the last 90 days<span className="block text-[12px] text-muted">Logged by the seller</span></Fact>}
          </ul>
        </section>

        {policies.length > 0 && (
          <section className="mt-3 rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.06)]">
            <h2 className="text-[13px] font-medium text-muted">The seller&apos;s promises</h2>
            <dl className="mt-3 space-y-4">
              {policies.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[13px] font-medium text-ink">{k}</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-[14.5px] leading-relaxed text-ink-2">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section className="mt-3 rounded-[24px] bg-black/[.03] p-5 text-[13.5px] leading-relaxed text-ink-2">
          <p className="font-medium text-ink">Buying safely</p>
          <p className="mt-1">Only pay the number shown above. If someone messages you from a different number claiming to be {link.title}, don&apos;t pay. Agree on the price, delivery date and refund terms in the chat before sending money.</p>
          <Link href={`/p/${link.slug}/report`} className="mt-3 inline-block text-[13px] font-medium text-muted underline underline-offset-4 hover:text-ink">Report a problem with this seller</Link>
        </section>

        {/* Make your own */}
        <section className="mt-8 overflow-hidden rounded-[28px] bg-[#06140c] p-6 text-center text-white">
          <div className="mx-auto w-fit"><Mark size={44} /></div>
          <h2 className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.03em]">Sell on WhatsApp too?</h2>
          <p className="mx-auto mt-2 max-w-[320px] text-[14.5px] leading-relaxed text-white/70">Get a page like this, links that show which post brought each buyer, and an AI agent that does the busywork.</p>
          <Link href={join} className="mx-auto mt-5 flex h-12 max-w-[280px] items-center justify-center gap-2 rounded-full bg-[#00c46a] text-[15px] font-semibold text-[#06140c] transition hover:bg-[#00b862] active:scale-[.98]">
            Create your page
          </Link>
          <p className="mt-3 text-[12px] text-white/50">Takes 2 minutes · 7 days free · Cancel any time</p>
        </section>
        <Link href={`/?src=profile&from=${link.slug}`} className="mt-6 flex items-center justify-center gap-1.5 text-[12.5px] text-muted hover:text-ink">
          Made with <span className="font-semibold text-ink">knotfy</span>
        </Link>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#f7f7f5] via-[#f7f7f5]/95 to-transparent px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-6">
        <a href={chatHref} className="mx-auto flex h-[54px] max-w-[448px] items-center justify-center gap-2.5 rounded-full bg-[#00c46a] text-[16px] font-semibold text-[#06140c] shadow-[0_14px_34px_-12px_rgba(0,160,85,.85)] transition hover:bg-[#00b862] active:scale-[.98]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
          Chat on WhatsApp
        </a>
      </div>
    </div>
  );
}
