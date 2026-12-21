import { isFree, parseTrade } from "@/lib/trade";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTrustPage, duration, maskPhone } from "@/lib/trust";
import { formatPhone, phoneCountry } from "@/lib/phone";
import { Logo, Mark } from "@/components/ui";
import { PLATFORMS, readSocials } from "@/lib/socials";
import { SocialGlyph, SocialIcon } from "@/components/social-icon";
import { categoryName } from "@/lib/categories";
import { iconUrl, previewAssets } from "@/lib/preview";
import { Avatar } from "@/components/avatar";
import { googleProducts, limitsFor } from "@/lib/plans";
import { onGoogle } from "@/lib/google-fast";
import { fmtMoney } from "@/lib/money";
import { bannerBackground, bannerGlow, ctaPage, designVars, effectiveDesign, parseDesign, type Section } from "@/lib/page-design";
import { pageFontClass } from "@/lib/page-fonts";
import { getUserId } from "@/lib/auth";
import { PhotoGallery } from "@/components/photo-viewer";
import { PageLiquid } from "@/components/page-liquid";
import { ChatGlyph, ShareButton, StickyCta } from "@/components/page-cta";
import { BannerColor, BannerPhoto } from "@/components/banner-photo";
import { BannerVideo } from "@/components/banner-video";
import { VerifiedBadge } from "@/components/verified-badge";
import { Announcement } from "@/components/announcement";
import { featureOn } from "@/lib/features";
import { WideChatPill } from "@/components/wide-chat-pill";
import { shopName } from "@/lib/shops";
import { db } from "@/lib/db";
import { OwnerBar } from "@/components/owner-bar";
import { sellerReviews } from "@/lib/buyer-reviews";
import { Stars } from "@/components/marketing/reviews";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ via?: string; draft?: string; wide?: string; banner?: string }> };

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
    // The business name leads the title so a search for the name finds this page. Pro and Business pages
    // go on Google; in early days complete trial and Starter pages too (never a page an admin rejected).
    title: `${t.link.title}${seoTail(t.link.category, t.link.city, t.link.categoryLabel)}`, description: desc,
    robots: { index: t.link.listing !== "rejected" && (await onGoogle(t.link.user, t.link.id)), follow: true }, alternates: { canonical: `${app}/p/${t.link.slug}` },
    openGraph: { title, description: t.link.previewText || desc, images: [image], type: "website", siteName: t.link.title },
    twitter: { card: "summary_large_image", images: [image.url] },
    ...(icon ? { icons: { icon, apple: icon } } : {}),
  };
}

function seoTail(cat: string, city: string, label = "") {
  const c = cat && cat !== "other" ? categoryName(cat) : label;
  const where = city.trim();
  if (c && where) return ` · ${c} in ${where}`;
  if (c) return ` · ${c}`;
  if (where) return ` · ${where}`;
  return " · Order on WhatsApp";
}

// The banner: about 30% of a phone screen. Photo or colour, it runs on behind the logo and name and melts into the
// page (BannerPhoto, BannerColor).
const BAND_H = "clamp(210px, 30svh, 280px)";
// Fine film grain: the paper feel of a printed page (tiny, tiled, no image request).
const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>")`;

function Fact({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--pg-soft)] text-[var(--pg-accent-ink)]">{icon}</span>
      <span className="text-[14px] leading-snug text-[var(--pg-ink-2)]">{children}</span>
    </li>
  );
}

const I = (d: string) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

export default async function ProfilePage({ params, searchParams }: P) {
  const { slug } = await params;
  const sp = await searchParams;
  const via = (sp.via ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
  const t = await getTrustPage(slug);
  if (!t) notFound();
  const { sales90, chats30, logo, photos, items, banner, bannerVideo } = t;
  const productPages = googleProducts(t.link.user);
  const albumsLive = t.link.user.role === "admin" || (await featureOn("albums")) || (await viewerIsAdmin()); // project album pages (Knotfy's own pages and admins always, to test)
  const itemOf = (id: string) => items.find((x) => x.id === id);
  // Unsaved edits from the seller's own dashboard preview. Only the signed-in owner ever sees a draft.
  const draft = sp.draft ? await readDraft(sp.draft, t.link.userId) : null;
  const link = draft?.fields ? { ...t.link, ...draft.fields } : t.link;
  const tr = parseTrade(link.trade); // builders, plumbers…: projects and quotes instead of products and orders
  const prop = !tr.on && link.category === "property", stay = !tr.on && link.category === "shortlets"; // estate agents and shortlets get their own words
  const towns = link.deliveryAreas.split(/[,;\n]|\band\b/).map((x) => x.trim()).filter(Boolean);
  // v2 Shop button: live for everyone once switched on in admin; before that only an admin sees it (to test).
  // The seller looking at their own page (same signed-in browser): show the way back to the dashboard.
  // Not inside the dashboard's own preview (?draft=), where it would be in the way.
  const owner = !sp.draft && (await getUserId()) === t.link.userId;
  const showShop = !!t.link.shopUrl && ((await featureOn("shop")) || (await viewerIsAdmin()));
  const phone = formatPhone(link.useBackup && link.backupPhone ? link.backupPhone : link.primaryPhone);
  const socials = readSocials(link.socials, { instagram: link.instagram, tiktok: link.tiktok }).slice(0, limitsFor(link.user).socials); // Starter 2, Pro 5, Business all
  const policies = [
    [tr.on ? "How long jobs take" : prop ? "Inspection times" : stay ? "Check-in and check-out" : "Delivery time", link.deliveryTime],
    [tr.on ? "Works in" : prop ? "Areas we cover" : stay ? "Locations" : "Delivers to", link.deliveryAreas],
    ["Payment", link.paymentMethods],
    [tr.on ? "Guarantee" : prop ? "Fees and terms" : stay ? "Cancellation and caution fee" : "Refunds & returns", link.refundPolicy],
  ].filter(([, v]) => v.trim());
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const cover = photos[0] ? `/api/photo/${photos[0]}` : t.hasImage ? `/api/preview/${link.id}?v=${(link.previewAt ?? link.updatedAt).getTime().toString(36)}` : null;
  const category = tr.on && tr.trade ? tr.trade : link.category && link.category !== "other" ? categoryName(link.category) : (link.categoryLabel ?? "");
  // Motto under the name: switched on from Admin → Features (admins always see it, to test).
  const motto = link.motto && ((await featureOn("motto")) || (await viewerIsAdmin())) ? link.motto : "";
  // Laptop design: switched on from Admin → Features; admins can preview it with ?wide=1.
  const wide = (await featureOn("wideProfile")) || (sp.wide === "1" && (await viewerIsAdmin()));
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
        "@type": "LocalBusiness", "@id": `${pageUrl}#business`, name: link.title, alternateName: [...new Set([link.title.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), `knotfy.com/${link.slug}`, link.slug].filter((n) => n && n !== link.title))], identifier: link.slug, description: link.bio || undefined, url: pageUrl,
        image: [logo ? `${app}/api/photo/${logo}` : `${app}/api/preview/${link.id}`, ...photos.slice(0, 5).map((id) => `${app}/api/photo/${id}`)],
        // The country comes from the seller's WhatsApp number (+234 → NG, +44 → GB); left out if unknown.
        address: link.city ? { "@type": "PostalAddress", addressLocality: link.city, addressCountry: phoneCountry(link.primaryPhone) ?? undefined } : undefined,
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
  // The seller's own look (Pro/Business); everyone else gets the default Knotfy look.
  const d = draft?.design && draft.as
    ? (() => { const x = parseDesign(JSON.stringify(draft.design)); return draft.as === "business" ? x : { ...x, hideBranding: false, gradientBg: false }; })() // "see it on your page" for a higher plan
    : effectiveDesign(draft?.design ? JSON.stringify(draft.design) : link.design, link.user);
  // Knotfy's own pages can point the main button at sign-up instead of WhatsApp. Sellers' buttons always open their chat.
  // The tap goes through /<name>/join, which counts it; the dashboard preview of unsaved changes opens the page itself.
  const ctaTarget = link.user.role === "admin" ? ctaPage(d, link.slug) : "";
  const joins = !!ctaTarget;
  const joinHref = `/${link.slug}/join?via=${via || "page"}`;
  const mainHref = !joins ? chatHref : draft ? ctaTarget : joinHref;
  const announceHref = !d.announceLink ? chatHref : link.user.role === "admin" && !draft ? `${joinHref}&b=offer` : d.announceLink;
  const mainCta = joins ? (d.cta && !/whats\s*app/i.test(d.cta) ? d.cta : "Join Knotfy") : (tr.on || prop || stay) && (!d.cta || /order|buy|shop/i.test(d.cta)) ? (tr.on ? "Request a quote" : prop ? "Book an inspection" : "Check availability") : d.cta || "Chat on WhatsApp";
  const tradeStats = !tr.on ? [] : [
    tr.jobs > 0 && { v: tr.jobs.toLocaleString(), l: tr.jobs === 1 ? "job finished" : "jobs finished", s: "jobs done" },
    tr.years > 0 && { v: `${tr.years} yrs`, l: "experience", s: "experience" },
    towns.length > 0 && { v: String(towns.length), l: towns.length === 1 ? "town served" : "towns served", s: towns.length === 1 ? "town" : "towns" },
  ].filter(Boolean) as { v: string; l: string; s: string }[];
  const stats = tradeStats.length ? tradeStats : [
    // On Knotfy's own page the button may open a web page, so those are people who tapped, not buyers who chatted.
    chats30 > 0 && (joins ? { v: chats30.toLocaleString(), l: chats30 === 1 ? "person tapped this month" : "people tapped this month", s: chats30 === 1 ? "person this month" : "people this month" } : { v: chats30.toLocaleString(), l: chats30 === 1 ? "buyer chatted this month" : "buyers chatted this month", s: chats30 === 1 ? "buyer this month" : "buyers this month" }),
    sales90 >= 3 && { v: sales90.toLocaleString(), l: "sales in 90 days", s: "sales, 90 days" },
    { v: duration(link.user.createdAt), l: "on Knotfy", s: "on Knotfy" },
  ].filter(Boolean) as { v: string; l: string; s: string }[];
  // Top banner (switch `banner`; admins see it while it's off, ?banner=0 hides it to compare). It replaces the cover card
  // and retires the full-page gradient: one picture at the top that melts into a calm page.
  const bannerOn = sp.banner !== "0" && ((await featureOn("banner")) || (await viewerIsAdmin()));
  const bannerPhoto = bannerOn && d.bannerMode === "photo" && banner ? banner : null;
  const clip = bannerPhoto && bannerVideo && (link.user.role === "admin" || (await featureOn("bannerVideo")) || (await viewerIsAdmin())) ? bannerVideo : null;
  const look = bannerOn ? { ...d, gradientBg: false, liquidOn: false } : d; // neither is drawn here, so cards take their plain, solid colours
  const card = "rounded-[var(--pg-card-radius)] bg-[var(--pg-card)] shadow-[0_0_0_1px_var(--pg-line)]";
  // Section labels: small capitals on the banner page (the quiet, printed look), the old label otherwise.
  const label = bannerOn ? "text-[11.5px] font-semibold uppercase tracking-[.14em] text-[var(--pg-muted)]" : "text-[13px] font-medium text-[var(--pg-muted)]";
  const headStyle: React.CSSProperties = d.font === "modern" ? {} : { fontFamily: d.font === "bold" ? "var(--pg-head), Impact, sans-serif" : "var(--pg-head), Georgia, serif", fontWeight: d.font === "elegant" ? 700 : 400, letterSpacing: d.font === "bold" ? "0.01em" : "-0.01em", ...(d.font === "bold" ? { textTransform: "uppercase" } : {}) };
  const official = link.user.role === "admin"; // Knotfy's own page: its reviewers use Knotfy, they didn't order from a shop
  // Buyer reviews (Admin → Features); admins see them before launch to check how they look.
  const reviewsOn = (await featureOn("buyerReviews")) || (await viewerIsAdmin());
  const rv = reviewsOn ? await sellerReviews(t.link.id) : { count: 0, avg: 0, items: [] };
  const reviewsBlock = (
    <section key="reviews" id="reviews" className={`mt-5 scroll-mt-24 p-5 ${card}`}>
      {rv.count > 0 ? (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className={label}>{official ? `${link.title} reviews` : "Reviews from buyers"}</h2>
              <p className="mt-1 flex items-center gap-2 text-[var(--pg-ink)]"><span className="text-[26px] font-semibold leading-none tracking-[-0.02em]">{rv.avg.toFixed(1)}</span><Stars value={rv.avg} size={17} /></p>
            </div>
            <span className="shrink-0 whitespace-nowrap pb-0.5 text-[13px] text-[var(--pg-muted)]">{rv.count} {rv.count === 1 ? "review" : "reviews"}</span>
          </div>
          <ul className="mt-4 divide-y divide-[var(--pg-line)]">
            {rv.items.slice(0, 3).map((r) => (
              <li key={r.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2"><span className="text-[14px] font-semibold text-[var(--pg-ink)]">{r.name}</span><Stars value={r.rating} size={13} /></div>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--pg-ink)]">{r.text}</p>
                <p className="mt-1 text-[12px] text-[var(--pg-muted)]">{r.date}{r.edited ? " · Edited" : ""}</p>
              </li>
            ))}
          </ul>
          {rv.items.length > 3 && (
            <details className="group mt-1">
              <summary className="cursor-pointer list-none py-2 text-[13.5px] font-medium text-[var(--pg-ink)] underline-offset-2 hover:underline">See all {rv.count} reviews</summary>
              <ul className="divide-y divide-[var(--pg-line)]">
                {rv.items.slice(3).map((r) => (
                  <li key={r.id} className="py-3.5">
                    <div className="flex items-center justify-between gap-2"><span className="text-[14px] font-semibold text-[var(--pg-ink)]">{r.name}</span><Stars value={r.rating} size={13} /></div>
                    <p className="mt-1 text-[14px] leading-relaxed text-[var(--pg-ink)]">{r.text}</p>
                    <p className="mt-1 text-[12px] text-[var(--pg-muted)]">{r.date}{r.edited ? " · Edited" : ""}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <Link href={`/p/${link.slug}/review`} className="mt-3 flex h-10 items-center justify-center rounded-full text-[13.5px] font-semibold text-[var(--pg-ink)] shadow-[0_0_0_1px_var(--pg-line)]">{official ? `Using ${link.title}?` : tr.on ? `Worked with ${link.title}?` : `Bought from ${link.title}?`} Write a review</Link>
        </>
      ) : (
        <Link href={`/p/${link.slug}/review`} className="flex items-center justify-between gap-3">
          <span><span className="block text-[14.5px] font-semibold text-[var(--pg-ink)]">{official ? `Using ${link.title}?` : tr.on ? `Worked with ${link.title}?` : `Bought from ${link.title}?`}</span><span className="block text-[13px] text-[var(--pg-muted)]">Be the first to leave a review</span></span>
          <Stars value={0} size={15} />
        </Link>
      )}
    </section>
  );
  // Shared by the phone and laptop banner headers.
  const metaLine = [category, link.city, d.stats && stats.length === 1 ? `${stats[0].v} ${stats[0].s}` : ""].filter(Boolean).join("  ·  ");
  const socialRow = socials.length > 0 && !d.hidden.includes("socials") && (
    <div className="-ml-2.5 mt-3 flex flex-wrap items-center">
      {socials.map((x) => (
        <a key={`${x.p}:${x.h}`} href={PLATFORMS[x.p].url(x.h)} target="_blank" rel="noopener nofollow" aria-label={`${PLATFORMS[x.p].name} ${PLATFORMS[x.p].show(x.h)}`} title={`${PLATFORMS[x.p].name} · ${PLATFORMS[x.p].show(x.h)}`} className="grid h-11 w-11 place-items-center rounded-full text-[var(--pg-ink)] transition hover:bg-[var(--pg-soft)] active:scale-90">
          <SocialGlyph p={x.p} size={21} />
        </a>
      ))}
    </div>
  );
  const blocks: Record<Section, React.ReactNode> = {
    reviews: reviewsOn && reviewsBlock,
    socials: socials.length > 0 && !bannerOn && (
      <section key="socials" className="mt-3 space-y-2">
        {socials.map((x) => (
          <a key={`${x.p}:${x.h}`} href={PLATFORMS[x.p].url(x.h)} target="_blank" rel="noopener nofollow" className={`flex items-center gap-3.5 px-3.5 py-3 transition active:scale-[.99] ${card}`}>
            <span className="shrink-0 rounded-[12px] shadow-[0_0_0_1px_var(--pg-line)]"><SocialIcon p={x.p} size={38} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-medium text-[var(--pg-ink)]">{PLATFORMS[x.p].name}</span>
              <span className="block truncate text-[13px] text-[var(--pg-muted)]">{PLATFORMS[x.p].show(x.h)}</span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--pg-muted)]" aria-hidden><path d="M7 17 17 7M9 7h8v8" /></svg>
          </a>
        ))}
      </section>
    ),
    gallery: photos.length > 0 && (
      <section key="gallery" className="mt-5">
        <h2 className={`px-1 ${label}`}>{tr.on ? "Projects" : prop ? "Listings" : stay ? "Rooms and apartments" : `From ${link.title}`}</h2>
        <PhotoGallery seller={link.title} logo={logo ? `/api/photo/${logo}` : null} cta={mainCta} ctaHref={mainHref} chatHref={chatHref}
          photos={photos.map((id) => { const it = itemOf(id); return { id, name: [it?.name, it?.place].filter(Boolean).join(" · ") || null, price: it?.price != null ? fmtMoney(it.price, link.user.currency) : null, href: (productPages && it?.name) || (albumsLive && it?.album) ? `/p/${link.slug}/item/${id}` : null }; })} />
      </section>
    ),
    confirm: (
      <section key="confirm" className={`mt-5 px-5 py-2 ${card}`}>
        <h2 className={`pt-3 ${label}`}>What Knotfy can confirm</h2>
        <ul className="divide-y divide-[var(--pg-line)]">
          <Fact icon={I("M12 8v4l2.5 2.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z")}>{tr.on ? "Working" : "Selling"} with Knotfy for <b className="font-medium text-[var(--pg-ink)]">{duration(link.user.createdAt)}</b></Fact>
          <Fact icon={I("M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2")}>
            Same WhatsApp number for <b className="font-medium text-[var(--pg-ink)]">{duration(link.phoneSince)}</b>
            <span className="mt-0.5 block font-mono text-[12.5px] text-[var(--pg-muted)]">{maskPhone(phone)}</span>
          </Fact>
          {sales90 >= 3 && <Fact icon={I("M5 12.5l4.5 4.5L19 7.5")}><b className="font-medium text-[var(--pg-ink)]">{sales90.toLocaleString()} sales</b> recorded in the last 90 days<span className="block text-[12px] text-[var(--pg-muted)]">Logged by the seller</span></Fact>}
        </ul>
      </section>
    ),
    promises: policies.length > 0 && (
      <section key="promises" className={`mt-3 p-5 ${card}`}>
        <h2 className={label}>{tr.on ? "Promises to clients" : <>The seller&apos;s promises</>}</h2>
        <dl className="mt-3 space-y-4">
          {policies.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[13px] font-medium text-[var(--pg-ink)]">{k}</dt>
              <dd className="mt-0.5 whitespace-pre-line text-[14.5px] leading-relaxed text-[var(--pg-ink-2)]">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    ),
    safety: (
      <section key="safety" className="mt-3 rounded-[var(--pg-card-radius)] bg-[var(--pg-card-2)] p-5 text-[13.5px] leading-relaxed text-[var(--pg-ink-2)] shadow-[0_0_0_1px_var(--pg-line)]">
        <p className={bannerOn ? label : "font-medium text-[var(--pg-ink)]"}>{tr.on ? "Hiring safely" : prop ? "Renting or buying safely" : stay ? "Booking safely" : "Buying safely"}</p>
        {prop ? <p className="mt-1">Only deal with the number shown above. Inspect the property in person before paying anything, ask to see the documents (such as the C of O or the landlord&apos;s authority), and get a receipt for every payment.</p>
        : stay ? <p className="mt-1">Only deal with the number shown above. Ask for recent photos or a video call of the exact apartment, agree on the dates, price and caution fee in the chat, and get a receipt before you arrive.</p>
        : tr.on
          ? <p className="mt-1">Only deal with the number shown above. Agree on the price, the stages, when each payment is due and the finish date before work starts, and pay by stage as the work is done, not everything at once.</p>
          : <p className="mt-1">Only pay the number shown above. If someone messages you from a different number claiming to be {link.title}, don&apos;t pay. Agree on the price, delivery date and refund terms in the chat before sending money.</p>}
        <Link href={`/p/${link.slug}/report`} className="mt-3 inline-block text-[13px] font-medium text-[var(--pg-muted)] underline underline-offset-4">Report a problem with this {tr.on ? "business" : "seller"}</Link>
      </section>
    ),
  };

  return (
    <div className={`relative isolate min-h-dvh overflow-x-clip pb-36 ${pageFontClass(d.font)} ${wide ? "lg:pb-16" : ""}`} style={{ ...designVars(look), background: "var(--pg-bg)", backgroundAttachment: "fixed" } as React.CSSProperties}>
      {d.liquidOn && !bannerOn && <PageLiquid d={d} />}
      {bannerOn && <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 opacity-[.07] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />}
      {bannerOn && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden lg:!h-[500px]" style={{ height: `calc(${BAND_H} + 130px)` }}>
          {bannerPhoto && clip
            ? <BannerVideo id={clip} src={`/api/photo/${bannerPhoto}`} x={d.bannerX} y={d.bannerY} light={d.bannerLight} dark={d.mode === "dark"} eager />
            : bannerPhoto
            ? <BannerPhoto src={`/api/photo/${bannerPhoto}`} x={d.bannerX} y={d.bannerY} light={d.bannerLight} dark={d.mode === "dark"} eager />
            : <BannerColor fill={bannerBackground(d)} glow={bannerGlow(d)} dark={d.mode === "dark"} />}
        </div>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {owner && <OwnerBar floating={bannerOn} />}
      {/* Knotfy bar: who made this page, and a way in for buyers who sell too (Business can remove it) */}
      {!d.hideBranding && (
        <div id="kn-brand-bar" className={`${bannerOn ? "absolute inset-x-0 top-0" : "sticky top-0"} z-30 px-3 pt-3`}>
          <div className={`mx-auto flex h-12 max-w-[480px] items-center justify-between rounded-full bg-white/80 pl-3.5 pr-1.5 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_10px_30px_-18px_rgba(17,24,20,.35)] backdrop-blur-xl ${wide ? "lg:max-w-[1180px]" : ""}`}>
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
      )}
      <main className={`mx-auto max-w-[480px] px-4 ${bannerOn ? "px-5" : d.hideBranding ? "pt-5" : "pt-3"} ${wide ? "lg:max-w-[1180px] lg:px-8 lg:pt-6" : ""}`}>
        {d.announcement && !bannerOn && <Announcement text={d.announcement} title={d.announceTitle} style={draft?.as ? "bar" : d.announceStyle} seller={link.title} logo={logo ? `/api/photo/${logo}` : null} cta={d.announceCta || (d.announceLink ? "Open" : "Chat on WhatsApp")} chatHref={announceHref} external={!!d.announceLink} preview={!!draft} />}
        {wide && bannerOn && (
          /* Laptop, banner page: the phone header laid out wide, straight on the page (no card). */
          <section className="relative hidden pt-[238px] lg:block">
            <div className="flex items-end justify-between gap-8">
              <div className="shrink-0 rounded-full p-[5px] shadow-[0_18px_40px_-18px_rgba(0,0,0,.55)]" style={{ background: "var(--pg-fade)" }}>
                <Avatar name={link.title} src={logo ? `/api/photo/${logo}` : null} size={128} />
              </div>
              <div className="flex items-center gap-3 pb-1">
                <ShareButton url={pageUrl} title={link.title} />
                <a href={mainHref} className="flex h-[52px] items-center gap-2.5 rounded-[var(--pg-radius)] px-8 text-[15.5px] font-semibold transition hover:opacity-90 active:scale-[.98]" style={{ background: "var(--pg-ink)", color: "var(--pg-fade)" }}>
                  <ChatGlyph />
                  {mainCta}
                </a>
              </div>
            </div>
            <div className="mt-6 flex items-end justify-between gap-12">
              <div className="min-w-0 flex-1">
                <div className="text-[46px] font-semibold leading-[1.04] tracking-[-0.035em] text-[var(--pg-ink)]" style={headStyle}>{link.title}{link.user.verifiedAt && <VerifiedBadge seller={link.title} since={link.user.createdAt.toLocaleDateString("en-GB", { month: "long", year: "numeric" })} how={link.user.verifiedHow} />}</div>
                {motto && <p className="mt-2 text-[17px] font-medium italic text-[var(--pg-ink-2)]">{motto}</p>}
                {metaLine && <p className="mt-2 text-[15px] text-[var(--pg-muted)]">{metaLine}</p>}
                {link.bio && <p className="mt-4 max-w-[620px] whitespace-pre-line text-[16.5px] leading-[1.6] text-[var(--pg-ink-2)]">{link.bio}</p>}
                {socialRow}
              </div>
              {d.stats && stats.length > 1 && (
                <div className="flex shrink-0 pb-2">
                  {stats.map((x, i) => (
                    <div key={x.l} className={i ? "ml-8 border-l border-[var(--pg-line)] pl-8" : ""}>
                      <p className="whitespace-nowrap text-[26px] font-semibold leading-none tracking-[-0.02em] tabular text-[var(--pg-ink)]">{x.v}</p>
                      <p className="mt-2 whitespace-nowrap text-[13px] leading-none text-[var(--pg-muted)]">{x.s}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
        {wide && !bannerOn && (
          /* Laptop: a calm, premium header. Wide cover, the profile picture overlapping it, the name large,
             details quiet, one clear way to order. */
          <section className={`hidden overflow-hidden rounded-[32px] bg-[var(--pg-card)] shadow-[0_0_0_1px_var(--pg-line),0_40px_80px_-50px_rgba(17,24,20,.45)] lg:block`}>
            {d.cover === "photo" && (
              <div className="relative h-[320px] overflow-hidden bg-[var(--pg-soft)]">
                {cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={cover} alt={`${link.title} cover`} className="h-full w-full object-cover" />}
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/20 to-transparent" />
              </div>
            )}
            <div className="flex items-start gap-9 px-12 pb-11">
              <div className={`relative z-10 shrink-0 rounded-full bg-[var(--pg-card)] p-1.5 shadow-[0_20px_44px_-20px_rgba(0,0,0,.55)] ${d.cover === "photo" ? "-mt-[78px]" : "mt-10"}`}>
                <Avatar name={link.title} src={logo ? `/api/photo/${logo}` : null} size={136} ring />
              </div>
              <div className="min-w-0 flex-1 pt-8">
                {(category || link.city) && <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--pg-muted)]">{[category, link.city].filter(Boolean).join("  ·  ")}</p>}
                <p className="mt-2 text-[44px] font-semibold leading-[1.04] tracking-[-0.035em] text-[var(--pg-ink)]" style={headStyle}>{link.title}</p>
                {motto && <p className="mt-2 text-[17px] italic text-[var(--pg-ink-2)]">{motto}</p>}
                {link.bio && <p className="mt-4 max-w-[640px] whitespace-pre-line text-[16.5px] leading-[1.65] text-[var(--pg-ink-2)]">{link.bio}</p>}
                {d.stats && stats.length > 0 && (
                  <div className="mt-7 flex">
                    {stats.map((x, i) => (
                      <div key={x.l} className={i ? "ml-10 border-l border-[var(--pg-line)] pl-10" : ""}>
                        <p className="text-[24px] font-semibold tracking-[-0.02em] tabular text-[var(--pg-ink)]">{x.v}</p>
                        <p className="mt-0.5 text-[12.5px] text-[var(--pg-muted)]">{x.l}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="shrink-0 pt-10 text-center">
                <a href={mainHref} className="flex h-[56px] items-center gap-2.5 rounded-[var(--pg-radius)] px-8 text-[16px] font-semibold transition hover:brightness-105 active:scale-[.98]" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)", boxShadow: "var(--pg-btn-shadow)" }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
                  {mainCta}
                </a>
                {!joins && <p className="mt-2.5 text-[12px] text-[var(--pg-muted)]">Opens a chat on WhatsApp</p>}
              </div>
            </div>
          </section>
        )}
        {bannerOn ? (
          /* The header on the banner, left-aligned like a printed page: the logo in a clean page-coloured ring
             overlapping the banner, Share on the right, the name large, then the quiet details, plain social icons,
             the numbers in one row, and one ink button. */
          <section className={`relative ${wide ? "lg:hidden" : ""}`} style={{ paddingTop: `calc(${BAND_H} - 62px)` }}>
            <div className="flex items-end justify-between gap-3">
              <div className="rounded-full p-[4px] shadow-[0_12px_30px_-14px_rgba(0,0,0,.5)]" style={{ background: "var(--pg-fade)" }}>
                <Avatar name={link.title} src={logo ? `/api/photo/${logo}` : null} size={84} />
              </div>
              <div className="pb-1"><ShareButton url={pageUrl} title={link.title} /></div>
            </div>
            <h1 className="mt-4 text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] text-[var(--pg-ink)]" style={headStyle}>{link.title}{link.user.verifiedAt && <VerifiedBadge seller={link.title} since={link.user.createdAt.toLocaleDateString("en-GB", { month: "long", year: "numeric" })} how={link.user.verifiedHow} />}</h1>
            {motto && <p className="mt-1 text-[15px] font-medium italic text-[var(--pg-ink-2)]">{motto}</p>}
            {metaLine && <p className="mt-1.5 text-[13.5px] text-[var(--pg-muted)]">{metaLine}</p>}
            {link.bio && <p className="mt-3.5 whitespace-pre-line text-[15px] leading-[1.6] text-[var(--pg-ink-2)]">{link.bio}</p>}
            {socialRow}
            {d.stats && stats.length > 1 && (
              <div className="mt-4 grid border-t border-[var(--pg-line)] pt-4" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
                {stats.map((x, i) => (
                  <div key={x.l} className={`min-w-0 ${i ? "border-l border-[var(--pg-line)] pl-4" : "pr-4"}`}>
                    <p className="whitespace-nowrap text-[18px] font-semibold leading-none tracking-[-0.02em] tabular text-[var(--pg-ink)]">{x.v}</p>
                    <p className="mt-1.5 whitespace-nowrap text-[12px] leading-none text-[var(--pg-muted)]">{x.s}</p>
                  </div>
                ))}
              </div>
            )}
            <a id="kn-cta" href={mainHref} className="mt-6 flex h-[52px] items-center justify-center gap-2.5 rounded-[var(--pg-radius)] text-[15.5px] font-semibold transition active:scale-[.98]" style={{ background: "var(--pg-ink)", color: "var(--pg-fade)" }}>
              <ChatGlyph />
              {mainCta}
            </a>
          </section>
        ) : (
          <section className={`overflow-hidden ${card} shadow-[0_0_0_1px_var(--pg-line),0_20px_50px_-30px_rgba(17,24,20,.35)] ${wide ? "lg:hidden" : ""}`}>
            {d.cover === "photo" && (
              <div className={`relative h-40 overflow-hidden bg-[var(--pg-soft)] sm:h-48 ${wide ? "lg:h-[300px]" : ""}`}>
                {cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={cover} alt="" className="h-full w-full object-cover" />}
                {cover && <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/25 to-transparent" />}
              </div>
            )}
            <div className={`px-5 pb-6 text-center ${d.cover === "plain" ? "pt-7" : ""} ${wide ? "lg:flex lg:items-start lg:gap-8 lg:px-10 lg:pb-9 lg:text-left" : ""}`}>
              <div className={`relative z-10 mx-auto grid h-[92px] w-[92px] place-items-center rounded-full bg-[var(--pg-card)] shadow-[0_10px_24px_-10px_rgba(0,0,0,.45)] ${d.cover === "photo" ? "-mt-11" : ""} ${wide ? "lg:mx-0 lg:h-[140px] lg:w-[140px] lg:shrink-0" + (d.cover === "photo" ? " lg:-mt-20" : "") : ""}`}>
                <span className={wide ? "lg:hidden" : ""}><Avatar name={link.title} src={logo ? `/api/photo/${logo}` : null} size={86} ring /></span>
                {wide && <span className="hidden lg:block"><Avatar name={link.title} src={logo ? `/api/photo/${logo}` : null} size={132} ring /></span>}
              </div>
              <div className={wide ? "lg:min-w-0 lg:flex-1 lg:pt-1" : ""}>
              <h1 className={`mt-3 text-[25px] font-semibold leading-tight tracking-[-0.03em] text-[var(--pg-ink)] ${wide ? "lg:text-[42px] lg:leading-[1.05]" : ""}`} style={headStyle}>{link.title}{link.user.verifiedAt && <VerifiedBadge seller={link.title} since={link.user.createdAt.toLocaleDateString("en-GB", { month: "long", year: "numeric" })} how={link.user.verifiedHow} />}</h1>
              {motto && <p className="mt-1 text-[14.5px] font-medium italic text-[var(--pg-ink-2)]">{motto}</p>}
              {(category || link.city) && <p className="mt-1 text-[13.5px] text-[var(--pg-muted)]">{[category, link.city].filter(Boolean).join(" · ")}</p>}
              {link.bio && <p className={`mx-auto mt-3 max-w-[360px] whitespace-pre-line text-[15px] leading-relaxed text-[var(--pg-ink-2)] ${wide ? "lg:mx-0 lg:max-w-[640px] lg:text-[16px]" : ""}`}>{link.bio}</p>}
              {d.stats && stats.length > 0 && (
                <div className={`mt-5 grid divide-x divide-[var(--pg-line)] rounded-[18px] bg-[var(--pg-card-2)] py-3 shadow-[inset_0_0_0_1px_var(--pg-line)] ${stats.length === 3 ? "grid-cols-3" : stats.length === 2 ? "grid-cols-2" : "grid-cols-1"} ${wide ? "lg:max-w-[460px] lg:text-left [&>div]:lg:px-5" : ""}`}>
                  {stats.map((x) => (
                    <div key={x.l} className="px-2">
                      <p className="text-[17px] font-semibold tracking-[-0.02em] tabular text-[var(--pg-ink)]">{x.v}</p>
                      <p className="mt-0.5 text-[11.5px] leading-tight text-[var(--pg-muted)]">{x.l}</p>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </div>
          </section>
        )}
        {tr.on && (tr.available || tr.services.length > 0) && (
          <section className={`mt-5 p-5 ${card}`}>
            {tr.available && (
              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold ${isFree(tr.available) ? "bg-[#e3f6ec] text-[#0b5a36]" : "bg-[#fdf1dc] text-[#7a4a06]"}`}>
                <span className={`h-2 w-2 rounded-full ${isFree(tr.available) ? "animate-pulse bg-[#16a35f]" : "bg-[#d98a12]"}`} />
                {tr.available}
              </span>
            )}
            {tr.services.length > 0 && (
              <>
                <h2 className={`${tr.available ? "mt-4" : ""} ${label}`}>What we do</h2>
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {tr.services.map((x) => <li key={x} className="rounded-full bg-[var(--pg-soft)] px-3.5 py-1.5 text-[13.5px] font-medium text-[var(--pg-ink)] shadow-[inset_0_0_0_1px_var(--pg-line)]">{x}</li>)}
                </ul>
              </>
            )}
            {towns.length > 0 && <p className="mt-4 flex items-center gap-1.5 text-[13.5px] text-[var(--pg-muted)]"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>Works in {towns.join(", ")}</p>}
          </section>
        )}
        {bannerOn && d.announcement && <div className="mt-4"><Announcement text={d.announcement} title={d.announceTitle} style={draft?.as ? "bar" : d.announceStyle} seller={link.title} logo={logo ? `/api/photo/${logo}` : null} cta={d.announceCta || (d.announceLink ? "Open" : "Chat on WhatsApp")} chatHref={announceHref} external={!!d.announceLink} preview={!!draft} /></div>}

        {showShop && (
          <a href={`/${link.slug}/shop${via ? `?via=${via}` : ""}`} className={`mt-3 flex items-center gap-3.5 px-3.5 py-3 transition active:scale-[.99] ${card}`}>
            <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[12px] bg-[var(--pg-soft)] text-[var(--pg-accent-ink)]">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 9h16l-1.2 10.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8zM8.5 9V7a3.5 3.5 0 0 1 7 0v2" /></svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold text-[var(--pg-ink)]">Visit my store</span>
              <span className="block truncate text-[13px] text-[var(--pg-muted)]">See everything and order · {shopName(link.shopUrl)}</span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--pg-muted)]" aria-hidden><path d="M7 17 17 7M9 7h8v8" /></svg>
          </a>
        )}
        <div className={`${wide ? "lg:hidden" : ""} ${bannerOn ? "[&>section]:!mt-8" : ""}`}>{d.order.filter((k) => !d.hidden.includes(k)).map((k) => blocks[k])}</div>
        {wide && (() => {
          const show = (k: Section) => !d.hidden.includes(k);
          const side = d.order.filter((k) => show(k) && (k === "confirm" || (k === "socials" && !bannerOn) || k === "safety"));
          return (
            <div className="mt-12 hidden items-start gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0">
                {show("gallery") && photos.length > 0 && (
                  <section>
                    <div className="flex items-end justify-between border-b border-[var(--pg-line)] pb-4">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--pg-muted)]">{tr.on ? "Projects" : "Products"}</p>
                        <h2 className="mt-1.5 text-[26px] font-semibold tracking-[-0.025em] text-[var(--pg-ink)]" style={headStyle}>{tr.on ? `Work by ${link.title}` : `From ${link.title}`}</h2>
                      </div>
                      <span className="pb-1 text-[13px] text-[var(--pg-muted)]">{photos.length} {tr.on ? (photos.length === 1 ? "project" : "projects") : photos.length === 1 ? "item" : "items"}</span>
                    </div>
                    <div className="mt-6 grid grid-cols-3 gap-x-6 gap-y-8">
                      {photos.map((id) => {
                        const it = itemOf(id);
                        const tile = (
                          <>
                            <div className="aspect-[4/5] overflow-hidden rounded-[22px] bg-black/[.04] shadow-[0_0_0_1px_var(--pg-line)]">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={`/api/photo/${id}`} alt={it?.name ? `${it.name} from ${link.title}` : `From ${link.title}`} loading="lazy" className="h-full w-full object-cover transition duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]" />
                            </div>
                            {(it?.name || it?.price != null) && (
                              <div className="mt-3 px-0.5">
                                {it?.name && <p className="truncate text-[15px] font-medium text-[var(--pg-ink)]">{it.name}</p>}
                                {it?.price != null && <p className="mt-0.5 text-[14px] text-[var(--pg-muted)]">{fmtMoney(it.price, link.user.currency)}</p>}
                              </div>
                            )}
                          </>
                        );
                        return productPages && it?.name
                          ? <Link key={id} href={`/p/${link.slug}/item/${id}`} className="group block">{tile}</Link>
                          : <div key={id} className="group">{tile}</div>;
                      })}
                    </div>
                  </section>
                )}
                {show("reviews") && reviewsOn && <div className="mt-12 [&>section]:mt-0">{blocks.reviews}</div>}
                {show("promises") && policies.length > 0 && <div className="mt-12 [&>section]:mt-0">{blocks.promises}</div>}
              </div>
              <aside className="sticky top-24 space-y-4 [&>div>section]:mt-0">
                {side.map((k) => <div key={`s-${k}`}>{blocks[k]}</div>)}
              </aside>
            </div>
          );
        })()}
        {wide && <WideChatPill href={mainHref} label={mainCta} style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)", boxShadow: "var(--pg-btn-shadow)" }} />}

        {!d.hideBranding && (
          <>
            {/* Make your own */}
            <section className={`mt-8 overflow-hidden rounded-[28px] bg-[#06140c] p-6 text-center text-white ${wide ? "lg:mx-auto lg:mt-14 lg:max-w-[760px] lg:p-10" : ""}`}>
              <div className="mx-auto w-fit"><Mark size={44} /></div>
              <h2 className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.03em]">Sell on WhatsApp too?</h2>
              <p className="mx-auto mt-2 max-w-[320px] text-[14.5px] leading-relaxed text-white/70">Get a page like this, links that show which post brought each buyer, and an AI assistant that does the busywork.</p>
              <Link href={join} className="mx-auto mt-5 flex h-12 max-w-[280px] items-center justify-center gap-2 rounded-full bg-[#00c46a] text-[15px] font-semibold text-[#06140c] transition hover:bg-[#00b862] active:scale-[.98]">
                Create your page
              </Link>
              <p className="mt-3 text-[12px] text-white/50">Takes 2 minutes · 7 days free · Cancel any time</p>
            </section>
            <Link href={`/?src=profile&from=${link.slug}`} className="mt-6 flex items-center justify-center gap-1.5 text-[12.5px] text-[var(--pg-muted)]">
              Made with <span className="font-semibold text-[var(--pg-ink)]">knotfy</span>
            </Link>
          </>
        )}
      </main>

      {bannerOn ? <div className={wide ? "lg:hidden" : ""}><StickyCta href={mainHref} label={mainCta} watch="kn-cta" /></div> : <div className={`fixed inset-x-0 bottom-0 z-20 px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-6 ${wide ? "lg:hidden" : ""}`} style={{ background: "linear-gradient(to top, var(--pg-fade) 0%, color-mix(in srgb, var(--pg-fade) 95%, transparent) 55%, transparent 100%)" }}>
        <a href={mainHref} className="mx-auto flex h-[54px] max-w-[448px] items-center justify-center gap-2.5 rounded-[var(--pg-radius)] text-[16px] font-semibold transition active:scale-[.98]" style={{ background: "var(--pg-btn)", color: "var(--pg-btn-ink)", boxShadow: "var(--pg-btn-shadow)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
          {mainCta}
        </a>
      </div>}
    </div>
  );
}

const DRAFT_FIELDS = { bio: 280, city: 80, deliveryTime: 120, deliveryAreas: 160, paymentMethods: 160, refundPolicy: 400 } as const;
async function readDraft(raw: string, ownerId: string): Promise<{ design?: unknown; as?: "pro" | "business"; fields?: Partial<Record<keyof typeof DRAFT_FIELDS, string>> } | null> {
  if (raw.length > 8000 || (await getUserId()) !== ownerId) return null;
  try {
    const v = JSON.parse(Buffer.from(raw.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    const fields: Partial<Record<keyof typeof DRAFT_FIELDS, string>> = {};
    if (v?.fields && typeof v.fields === "object") for (const [k, max] of Object.entries(DRAFT_FIELDS)) { const x = v.fields[k]; if (typeof x === "string") fields[k as keyof typeof DRAFT_FIELDS] = x.slice(0, max); }
    return { design: v?.design && typeof v.design === "object" ? v.design : undefined, as: v?.as === "pro" || v?.as === "business" ? v.as : undefined, fields: Object.keys(fields).length ? fields : undefined };
  } catch { return null; }
}

async function viewerIsAdmin() {
  const id = await getUserId();
  return !!id && (await db.user.findUnique({ where: { id }, select: { role: true } }))?.role === "admin";
}
