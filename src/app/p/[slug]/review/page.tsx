import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Avatar } from "@/components/avatar";
import { BannerColor, BannerPhoto } from "@/components/banner-photo";
import { BannerVideo } from "@/components/banner-video";
import { VerifiedBadge } from "@/components/verified-badge";
import { ReviewForm } from "./form";
import { featureOn } from "@/lib/features";
import { getUserId } from "@/lib/auth";
import { getTrustPage } from "@/lib/trust";
import { categoryName } from "@/lib/categories";
import { DEVICE_COOKIE, myReview } from "@/lib/buyer-reviews";
import { bannerBackground, bannerGlow, designVars, effectiveDesign } from "@/lib/page-design";
import { pageFontClass } from "@/lib/page-fonts";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const l = await db.link.findUnique({ where: { slug: slug.toLowerCase() }, select: { title: true } });
  return { title: l ? `Review ${l.title}` : "Review", robots: { index: false } };
}

/**
 * Where a buyer leaves a review: the seller sends this link on WhatsApp after a sale. It wears the seller's own
 * banner, logo, colours and font, so the buyer can see at a glance whose page they are reviewing.
 */
export default async function ReviewPage({ params }: P) {
  const { slug } = await params;
  const [t, viewer] = await Promise.all([getTrustPage(slug), getUserId()]);
  if (!t) notFound();
  const admin = !!viewer && (await db.user.findUnique({ where: { id: viewer }, select: { role: true } }))?.role === "admin";
  const [open, bannerLive] = await Promise.all([featureOn("buyerReviews"), featureOn("banner")]);
  if (!open && !admin) notFound();
  const { link, logo, banner, bannerVideo } = t;
  const bannerOn = bannerLive || admin;
  const d = effectiveDesign(link.design, link.user);
  const photo = d.bannerMode === "photo" && banner ? banner : null;
  const clip = photo && bannerVideo && (admin || link.user.role === "admin" || (await featureOn("bannerVideo"))) ? bannerVideo : null;
  const dark = d.mode === "dark";
  const official = link.user.role === "admin"; // Knotfy's own page: people review Knotfy itself, not an order
  const found = await myReview(link.id, (await cookies()).get(DEVICE_COOKIE)?.value);
  const mine = found && found.status !== "hidden" ? { name: found.name, rating: found.rating, text: found.text } : null;
  const headStyle: React.CSSProperties = d.font === "modern" ? {} : { fontFamily: d.font === "bold" ? "var(--pg-head), Impact, sans-serif" : "var(--pg-head), Georgia, serif", fontWeight: d.font === "elegant" ? 700 : 400, letterSpacing: d.font === "bold" ? "0.01em" : "-0.01em", ...(d.font === "bold" ? { textTransform: "uppercase" } : {}) };
  const meta = [link.categoryLabel || (link.category && link.category !== "other" ? categoryName(link.category) : ""), link.city].filter(Boolean).join("  ·  ");
  return (
    <div className={`relative isolate min-h-dvh overflow-x-clip pb-12 text-[var(--pg-ink)] ${pageFontClass(d.font)}`} style={{ ...designVars({ ...d, gradientBg: false, liquidOn: false }), background: "var(--pg-bg)" } as React.CSSProperties}>
      {bannerOn && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[330px] overflow-hidden">
          {photo && clip
            ? <BannerVideo id={clip} src={`/api/photo/${photo}`} x={d.bannerX} y={d.bannerY} light={d.bannerLight} dark={dark} eager />
            : photo
            ? <BannerPhoto src={`/api/photo/${photo}`} x={d.bannerX} y={d.bannerY} light={d.bannerLight} dark={dark} eager />
            : <BannerColor fill={bannerBackground(d)} glow={bannerGlow(d)} dark={dark} />}
        </div>
      )}
      <main className={`mx-auto max-w-[480px] px-5 ${bannerOn ? "pt-[138px]" : "pt-8"}`}>
        <div className="flex items-end justify-between gap-3">
          <Link href={`/p/${link.slug}`} aria-label={`${link.title}'s page`} className="rounded-full p-[4px] shadow-[0_12px_30px_-14px_rgba(0,0,0,.5)]" style={{ background: "var(--pg-fade)" }}>
            <Avatar name={link.title} src={logo ? `/api/photo/${logo}` : null} size={84} />
          </Link>
          <Link href={`/p/${link.slug}`} className="mb-1 flex h-9 items-center gap-1.5 rounded-full bg-[var(--pg-card)] px-3.5 text-[13px] font-semibold shadow-[0_0_0_1px_var(--pg-line)] transition active:scale-95">
            View page
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
        </div>
        <div className="mt-4 text-[30px] font-semibold leading-[1.08] tracking-[-0.035em]" style={headStyle}>{link.title}{link.user.verifiedAt && <VerifiedBadge seller={link.title} since={link.user.createdAt.toLocaleDateString("en-GB", { month: "long", year: "numeric" })} how={link.user.verifiedHow} />}</div>
        {meta && <p className="mt-1.5 text-[13.5px] text-[var(--pg-muted)]">{meta}</p>}
        <div className="mt-6 rounded-[var(--pg-card-radius)] bg-[var(--pg-card)] p-5 shadow-[0_0_0_1px_var(--pg-line),0_20px_50px_-30px_rgba(0,0,0,.3)] sm:p-6">
          <ReviewForm slug={link.slug} title={link.title} mine={mine} official={official} />
        </div>
        <Link href={`/p/${link.slug}`} className="mt-4 flex h-12 items-center justify-center rounded-[var(--pg-radius)] text-[14.5px] font-semibold shadow-[0_0_0_1px_var(--pg-line)] transition active:scale-[.98]">Go to {link.title}&apos;s page</Link>
      </main>
    </div>
  );
}
