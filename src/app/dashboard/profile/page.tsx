import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readSocials } from "@/lib/socials";
import { categoryName } from "@/lib/categories";
import { GuideSpot } from "@/components/guide-spot";
import { Suspense } from "react";
import { CopyButton } from "@/components/copy";
import { DetailsForm, PhotoStrip, PreviewFrame, ProfileHeader, SocialsEditor } from "@/components/profile-editor";
import { PageDesigner } from "@/components/page-designer";
import { PageTop } from "@/components/banner-editor";
import { BANNER_FILLS, type BannerFill, bannerBackground, bannerGlow, bannerOf, designVars, effectiveDesign, pageTier, parseDesign } from "@/lib/page-design";
import { access, limitsFor, tierName } from "@/lib/plans";
import { LandingSwitch } from "@/components/landing-switch";
import { ShopField } from "@/components/shop-field";
import { SharePreview } from "@/components/share-preview";
import { previewAssets } from "@/lib/preview";
import { featureFor, featureOn } from "@/lib/features";
import { shopName } from "@/lib/shops";
import { BuyerReviewsCard } from "@/components/buyer-reviews-card";
import { sellerReviews } from "@/lib/buyer-reviews";

export const metadata = { title: "Profile · Knotfy" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ link?: string; kind?: string }> }) {
  const user = await requireUser();
  const links = await db.link.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, slug: true } });
  if (!links.length) return null; // the first-run screen covers this
  const want = (await searchParams).link;
  const pick = links.find((l) => l.id === want) ?? links[0];
  const [link, media] = await Promise.all([
    db.link.findUniqueOrThrow({ where: { id: pick.id } }),
    db.linkPhoto.findMany({ where: { linkId: pick.id }, select: { id: true, kind: true, name: true, price: true, bigPrice: true, place: true }, orderBy: { position: "asc" } }),
  ]);
  const [reviewsFor, mottoOn, designOn, shopFor, shopLive, shopTaps, bannerFor, videoFor, albumsOn] = await Promise.all([featureFor("buyerReviews", user), featureFor("motto", user), featureFor("pageDesign", user), featureFor("shop", user), featureOn("shop"), db.shopTap.count({ where: { linkId: pick.id, createdAt: { gte: new Date(Date.now() - 30 * 864e5) } } }), featureFor("banner", user), featureFor("bannerVideo", user), featureFor("albums", user)]);
  const pv = await previewAssets(link.id);
  const [okRow, missRow] = await Promise.all([db.setting.findUnique({ where: { key: `socialok:${link.id}` } }), db.setting.findUnique({ where: { key: `socialcheck:${link.id}` } })]);
  const parseList = (v?: string) => { try { return v ? (JSON.parse(v) as string[]) : []; } catch { return []; } };
  const socialOk = parseList(okRow?.value), socialMissing = parseList(missRow?.value);
  const chans = await db.channel.findMany({ where: { linkId: pick.id, key: { not: "page" } }, select: { landing: true } });
  const logo = media.find((m) => m.kind === "logo")?.id ?? null;
  const photos = media.filter((m) => m.kind === "photo").map((m) => m.id);
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const host = app.replace(/^https?:\/\//, "");
  const subtitle = [link.category && link.category !== "other" ? categoryName(link.category) : link.categoryLabel, link.city].filter(Boolean).join(" · ") || "Add your city below";
  const version = `${link.updatedAt.getTime()}-${media.map((m) => m.id).join("")}`;

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-12">
      <div className="mx-auto max-w-[560px] space-y-6 xl:mx-0 xl:w-full">
        <div>
          <p className="text-[13.5px] text-muted">What buyers see first</p>
          <h1 className="mt-1 text-ink">Your profile</h1>
          <div className="mt-3 flex items-center gap-2">
            <a href={`/p/${link.slug}`} target="_blank" className="min-w-0 truncate rounded-full bg-white px-3.5 py-1.5 text-[13px] text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.07)] transition hover:text-ink">{host}/<span className="font-medium text-ink">{link.slug}</span></a>
            <CopyButton text={`${app}/${link.slug}`} />
          </div>
          <div className="mt-3"><LandingSwitch linkId={link.id} landing={link.landing} mixed={chans.some((c) => c.landing !== link.landing)} /></div>
          {links.length > 1 && (
            <div className="-mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
              {links.map((l) => (
                <Link key={l.id} href={`/dashboard/profile?link=${l.id}`} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${l.id === link.id ? "bg-ink text-white" : "bg-black/[.04] text-ink-2 hover:bg-black/[.07]"}`}>{l.title}</Link>
              ))}
            </div>
          )}
        </div>

        <Suspense><GuideSpot /></Suspense>
        <div id="guide-logo" className="scroll-mt-28" />
        {/* One card for the top of the page: the new one where the banner is on, the older cover card otherwise. */}
        {bannerFor ? (() => {
          const eff = effectiveDesign(link.design, user);
          return <PageTop key={`bn-${link.id}`} linkId={link.id} title={link.title} subtitle={subtitle} logo={logo} photo={media.find((m) => m.kind === "banner")?.id ?? null} video={videoFor ? media.find((m) => m.kind === "bannervideo")?.id ?? null : null} videoOn={videoFor} photos={photos}
            init={bannerOf(eff)} themeFill={bannerBackground({ ...eff, bannerFill: "theme" })} glows={Object.fromEntries((Object.keys(BANNER_FILLS) as BannerFill[]).map((f) => [f, bannerGlow({ ...eff, bannerFill: f })])) as Record<BannerFill, string>} pageBg={designVars({ ...eff, gradientBg: false })["--pg-bg"]} dark={eff.mode === "dark"} previewHref={`/p/${link.slug}`} />;
        })() : <ProfileHeader linkId={link.id} title={link.title} subtitle={subtitle} logo={logo} cover={photos[0] ?? null} previewHref={`/p/${link.slug}`} />}
        <div id="guide-photos" className="scroll-mt-28" /><PhotoStrip linkId={link.id} photos={photos} items={media.filter((m) => m.kind === "photo").map(({ id, name, price, bigPrice, place }) => ({ id, name, price: price ?? bigPrice, place }))} currency={user.currency} cover={!bannerFor} albums={albumsOn} />
        <div id="guide-social" className="scroll-mt-28" /><SocialsEditor key={link.id} linkId={link.id} confirmed={socialOk} missing={socialMissing} initial={readSocials(link.socials, { instagram: link.instagram, tiktok: link.tiktok })} limit={limitsFor(user).socials} planName={access(user).state === "trial" ? "Your trial" : tierName(user.tier)} />
        {shopFor && <ShopField key={`s-${link.id}-${link.shopUrl}`} linkId={link.id} initial={link.shopUrl} name={link.shopUrl ? shopName(link.shopUrl) : null} taps={shopTaps} live={shopLive} />}
        <DetailsForm key={`d-${link.id}`} link={link} mottoOn={mottoOn} startTrade={(await searchParams).kind === "trade"} />
        {reviewsFor && <BuyerReviewsCard official={user.role === "admin"} title={link.title} reviewUrl={`${(process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "")}/p/${link.slug}/review`} rv={await sellerReviews(link.id)} />}
        <SharePreview linkId={link.id} img={`/api/preview/${link.id}?v=${pv.v}`} title={link.previewTitle || link.title} text={link.previewText || link.bio || "Tap to chat on WhatsApp"} host={`${host}/${link.slug}`} custom={!!(link.previewImage || link.previewTitle || link.previewText)} />
        {designOn && <PageDesigner key={`pd-${link.id}`} official={user.role === "admin"} linkId={link.id} hideSections={reviewsFor ? [] : ["reviews"]} initial={parseDesign(link.design)} tier={pageTier(user)} liquidGrant={!!(user as { liquidGrant?: boolean }).liquidGrant} previewHref={`/p/${link.slug}`} coverChoice={!bannerFor} />}
      </div>

      <aside className="hidden xl:block">
        <div className="sticky top-24"><PreviewFrame src={`/p/${link.slug}`} version={version} /></div>
      </aside>
    </div>
  );
}
