import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { access } from "@/lib/plans";
import { fmtMoney } from "@/lib/money";
import { categoryName, EXPLORE_CHANNEL } from "@/lib/categories";
import { boostResults } from "@/lib/boost";
import { Card } from "@/components/ui";
import { CardKicker } from "@/components/dash/tint-icon";
import { ListingForm } from "@/components/promote/listing-form";
import { BoostBuilder } from "@/components/promote/boost-builder";
import { SPOTLIGHT_PACKS } from "@/lib/spotlight";
import { buySpotlight } from "./actions";

export const metadata = { title: "Promote · Knotfy" };

const STATUS: Record<string, [string, string]> = {
  pending_payment: ["Not paid", "bg-black/[.05] text-muted"],
  queued: ["In review", "bg-warn-soft text-warn"],
  live: ["Live", "bg-brand-soft text-brand-ink"],
  completed: ["Finished", "bg-[#eef5ff] text-[#0a6fd6]"],
  rejected: ["Refunded", "bg-danger-soft text-danger"],
};
const LISTING: Record<string, [string, string]> = {
  none: ["Not listed", "bg-black/[.05] text-muted"], pending: ["In review", "bg-warn-soft text-warn"],
  approved: ["Live on Explore", "bg-brand-soft text-brand-ink"], rejected: ["Not approved", "bg-danger-soft text-danger"],
};

import { FeaturedRequestCard } from "@/components/featured-request";
import { canBeFeatured } from "@/lib/featured";

export default async function PromotePage({ searchParams }: { searchParams: Promise<{ boost?: string; poster?: string; spotlight?: string }> }) {
  await (await import("@/lib/features")).gate("promote");
  const user = await requireUser();
  const sp = await searchParams;
  const pro = access(user).features;
  const since = new Date(Date.now() - 30 * 864e5);
  const [links, boosts] = await Promise.all([
    db.link.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, include: { channels: { where: { key: EXPLORE_CHANNEL.key } } } }),
    db.boost.findMany({ where: { userId: user.id, status: { not: "pending_payment" } }, orderBy: { createdAt: "desc" }, include: { link: { select: { title: true } } } }),
  ]);
  const exploreChats = await Promise.all(links.map((l) => (l.channels[0] ? db.handoff.count({ where: { channelId: l.channels[0].id, isBot: false, occurredAt: { gte: since } } }) : 0)));
  const results = await Promise.all(boosts.map((b) => boostResults(b.channelId)));
  const poster = sp.poster ? await db.poster.findFirst({ where: { id: sp.poster, userId: user.id }, select: { id: true, caption: true } }) : null;
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/^https?:\/\//, "");
  const feat = await db.featuredRequest.findFirst({ where: { userId: user.id, status: { in: ["pending", "live"] } }, orderBy: { createdAt: "desc" } }).catch(() => null);
  const featState = feat?.status === "live" && feat.endsAt && feat.endsAt > new Date() ? "live" : feat?.status === "pending" ? "pending" : "none";

  return (
    <div className="space-y-6">
      <div className="rise">
        <p className="text-[14px] font-medium text-brand">Promote</p>
        <h1 className="font-display mt-1.5 text-[34px] font-semibold leading-none sm:text-[42px]">Bring more buyers to your WhatsApp.</h1>
        <p className="mt-3 max-w-2xl text-[15px] text-ink-2">Get found by people already searching, and Boost when you want a rush. Every chat we bring you is tagged, so you see exactly what it was worth.</p>
      </div>

      {sp.spotlight === "paid" && <div className="rise rounded-2xl bg-brand-soft px-5 py-4 text-brand-ink"><b>You&apos;re at the top of Explore.</b> Your listing now shows first, marked Sponsored, on your category and city pages.</div>}
      {sp.spotlight === "error" && <div className="rise rounded-2xl bg-warn-soft px-5 py-4 text-warn">Paystack didn&apos;t respond. Nothing was charged. Please try again.</div>}
      {sp.boost === "paid" && <div className="rise rounded-2xl bg-brand-soft px-5 py-4 text-brand-ink"><b>Boost paid.</b> It&apos;s in our review queue; we&apos;ll email you when it goes live (usually within 24 hours).</div>}
      {!pro && <div className="rounded-2xl bg-warn-soft px-5 py-4 text-sm text-warn"><b>Promote is part of Pro.</b> <Link href="/dashboard/billing" className="font-semibold underline">Renew or choose a plan</Link> to list your business and run Boosts.</div>}

      <FeaturedRequestCard state={featState} eligible={canBeFeatured(user)} endsAt={feat?.endsAt?.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} />

      <Card className="p-5 sm:p-7">
        <CardKicker icon="pin" tint="teal" color="#0b9a90">Get Found · included in Pro</CardKicker>
        <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.03em]">Be listed where buyers look</h2>
        <p className="mt-1 max-w-2xl text-[14px] text-muted">Your trust page appears in <Link href="/explore" className="font-medium text-ink underline-offset-2 hover:underline">Knotfy Explore</Link> by category and city, and becomes a page Google can show when people search for your business. Chats from Explore show up in your dashboard as <b className="text-ink">Knotfy Explore</b>.</p>
        <div className="mt-5 divide-y divide-line">
          {links.map((l, i) => {
            const [label, cls] = LISTING[l.listing] ?? LISTING.none;
            return (
              <div key={l.id} className="py-5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-[16px] font-semibold">{l.title} <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${cls}`}>{label}</span></p>
                    <p className="text-[13px] text-muted">{l.category ? categoryName(l.category) : "No category"}{l.city ? ` · ${l.city}` : " · no city yet"}{l.listing === "approved" ? ` · ${exploreChats[i]} chats from Explore in 30 days` : ""}</p>
                  </div>
                  {l.listing === "approved" && <a href={`/p/${l.slug}`} target="_blank" className="text-[13px] font-medium text-brand">{base}/p/{l.slug} ↗</a>}
                </div>
                {l.listing === "rejected" && l.listingNote && <p className="mt-2 rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">{l.listingNote}</p>}
                {!l.trustEnabled ? (
                  <p className="mt-3 text-[13.5px] text-ink-2">Turn on your <Link href={`/dashboard/links/${l.id}#trust`} className="font-medium text-brand">trust page</Link> first. It&apos;s what buyers from Explore see.</p>
                ) : pro ? <ListingForm linkId={l.id} category={l.category} listing={l.listing} /> : null}
                {l.listing === "approved" && (() => {
                  const on = !!l.spotlightUntil && l.spotlightUntil > new Date();
                  return (
                    <div className="mt-4 rounded-[20px] bg-[#fff8eb] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14.5px] font-semibold">Top of Explore {on && <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-[11.5px] font-medium text-[#7a4b00]">On until {l.spotlightUntil!.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>}</p>
                          <p className="mt-0.5 text-[12.5px] text-[#7a4b00]">Show first on {l.category ? categoryName(l.category) : "your category"}{l.city ? `, ${l.city.split(",").pop()?.trim()}` : ""} and Explore, marked Sponsored. Buyers who tap chat with you on WhatsApp.{on ? " Buying more adds days." : ""}</p>
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        {SPOTLIGHT_PACKS.map((p) => (
                          <form key={p.id} action={buySpotlight}>
                            <input type="hidden" name="pack" value={p.id} /><input type="hidden" name="linkId" value={l.id} />
                            <button className="w-full rounded-2xl bg-white px-3 py-2.5 text-left shadow-[0_0_0_1px_rgba(122,75,0,.12)] transition hover:shadow-[0_0_0_1px_rgba(122,75,0,.3)]">
                              <span className="block text-[14.5px] font-semibold">{fmtMoney(p.price, "NGN")}</span>
                              <span className="block text-[12px] text-muted">{p.label}</span>
                            </button>
                          </form>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      </Card>

      {boosts.length > 0 && (
        <Card className="overflow-hidden">
          <div className="p-5 sm:px-7"><CardKicker icon="bolt" tint="orange" color="#e07a00">Your Boosts</CardKicker></div>
          <ul className="divide-y divide-line border-t border-line">
            {boosts.map((b, i) => {
              const [label, cls] = STATUS[b.status] ?? STATUS.queued;
              const r = results[i];
              return (
                <li key={b.id} className="grid grid-cols-2 items-center gap-4 px-5 py-4 sm:grid-cols-[1fr_repeat(4,100px)] sm:px-7">
                  <div className="col-span-2 sm:col-span-1">
                    <p className="flex items-center gap-2 text-[14.5px] font-semibold">{b.headline || b.link.title} <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{label}</span></p>
                    <p className="text-[12.5px] text-muted">{b.link.title} · {b.days} days{b.cities ? ` · ${b.cities}` : ""} · {b.createdAt.toLocaleDateString("en", { day: "numeric", month: "short" })}</p>
                  </div>
                  <div><p className="font-semibold tabular">{fmtMoney(b.total, "NGN")}</p><p className="text-[11px] text-muted">paid</p></div>
                  <div><p className="font-semibold tabular">{r.chats}</p><p className="text-[11px] text-muted">chats</p></div>
                  <div><p className="font-semibold tabular">{r.sales}</p><p className="text-[11px] text-muted">sales</p></div>
                  <div><p className="font-semibold tabular text-brand">{fmtMoney(r.revenue, user.currency, true)}</p><p className="text-[11px] text-muted">revenue</p></div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {pro && (
        <Card id="boost" className="scroll-mt-6 p-5 sm:p-7">
          <CardKicker icon="spark" tint="violet" color="#6a4dff">Boost</CardKicker>
          <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.03em]">Run an ad on Instagram and Facebook</h2>
          <p className="mb-6 mt-1 max-w-2xl text-[14px] text-muted">Pick a budget, let AI write the ad from your photo, and we launch it for you. The ad button opens your WhatsApp through a tracked link, so every chat it brings is counted.</p>
          <BoostBuilder poster={poster ? { id: poster.id, url: `/api/poster/${poster.id}`, caption: poster.caption } : null} defaultCity={links[0]?.city ?? ""} links={links.map((l) => ({ id: l.id, title: l.title, city: l.city, trust: l.trustEnabled, img: `/api/preview/${l.id}?v=${(l.previewAt ?? l.updatedAt).getTime().toString(36)}` }))} />
        </Card>
      )}
    </div>
  );
}
