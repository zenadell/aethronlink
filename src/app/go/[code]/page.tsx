import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { campaignStatus } from "@/lib/campaigns";
import { db } from "@/lib/db";
import { Mark } from "@/components/ui";

/** The page a campaign link opens (knotfy.com/go/<code>): the offer, the spots left, one button. */
export const dynamic = "force-dynamic";
type P = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await campaignStatus((await params).code);
  const plan = s?.c.tier === "business" ? "Business" : "Pro";
  const title = s?.hasOffer ? `${s.c.days} days of Knotfy ${plan}, free · Put your business on Google` : "Knotfy · Put your business on Google";
  return { title, description: "One professional page for your business: products, socials and a WhatsApp order button, and found on Google.", robots: { index: false } };
}

export default async function CampaignPage({ params }: P) {
  const s = await campaignStatus((await params).code);
  if (!s) notFound();
  const { c, left, open } = s;
  after(() => db.campaign.update({ where: { id: c.id }, data: { clicks: { increment: 1 } } }).catch(() => null));
  const plan = c.tier === "business" ? "Business" : "Pro";
  const pct = c.cap ? Math.round(((c.cap - left) / c.cap) * 100) : 100;

  return (
    <main className="min-h-dvh bg-[radial-gradient(120%_70%_at_50%_0%,#e6faee_0%,#f5f7ff_45%,#ffffff_100%)] px-4 py-10 text-[#111]">
      <div className="mx-auto w-full max-w-[460px]">
        <div className="flex items-center justify-center gap-2"><Mark size={30} /><span className="text-[20px] font-semibold tracking-[-0.02em]">knotfy</span></div>

        <div className="mt-8 rounded-[28px] bg-white p-6 shadow-[0_0_0_1px_rgba(0,0,0,.05),0_30px_60px_-30px_rgba(0,0,0,.25)]">
          {s.hasOffer && <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0a9f5c]">{open ? "Founding offer" : s.ended ? "Offer ended" : "Offer full"}</p>}
          <h1 className="mt-2 text-[30px] font-semibold leading-[1.08] tracking-[-0.03em]">Put your business on Google.</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-black/60">One professional page with your products, prices, every social and a WhatsApp order button. When buyers search your business name, they find you.</p>

          {/* The example */}
          <div className="mt-5 rounded-[18px] bg-[#f7f7f5] p-3.5">
            <div className="rounded-full bg-white px-3 py-2 text-[13px] text-black/60 shadow-[0_0_0_1px_rgba(0,0,0,.05)]">⌕&nbsp; Amaka Bags Lekki</div>
            <p className="mt-3 text-[12px] text-black/50">knotfy.com › p › amakabags</p>
            <p className="text-[16px] font-medium text-[#1a0dab]">Amaka Bags · Fashion &amp; bags in Lekki – Knotfy</p>
            <p className="mt-0.5 text-[12.5px] text-black/55">Handmade leather bags and totes. Order on WhatsApp.</p>
          </div>

          {s.hasOffer && open ? (
            <>
              <div className="mt-6 rounded-[18px] bg-[#0b1a12] p-4 text-white">
                <p className="text-[22px] font-semibold tracking-[-0.02em]">{c.days} days of {plan}, free</p>
                <p className="mt-1 text-[13.5px] text-white/65">Google listing, Explore, page design and more. No card needed to start.</p>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-[#00c46a]" style={{ width: `${Math.max(6, pct)}%` }} /></div>
                <p className="mt-2 text-[13px] font-medium text-[#7dffb6]">{left} of {c.cap} spots left</p>
              </div>
              <Link href={`/go/${c.code}/start`} className="mt-5 flex h-13 items-center justify-center rounded-full bg-[#111] py-3.5 text-[16px] font-semibold text-white">Claim my spot</Link>
              <p className="mt-3 text-center text-[12px] leading-snug text-black/45">One per WhatsApp number. Your free {c.days} days start when you create your page.</p>
            </>
          ) : (
            <>
              {s.hasOffer && <p className="mt-6 rounded-[14px] bg-black/[.04] px-4 py-3 text-[14px] text-black/70">{s.ended ? "This founding offer has ended." : `All ${c.cap} founding spots are taken.`} You can still start with a 7-day free trial.</p>}
              <Link href={`/go/${c.code}/start`} className="mt-5 flex h-13 items-center justify-center rounded-full bg-[#111] py-3.5 text-[16px] font-semibold text-white">Start my free trial</Link>
            </>
          )}
        </div>
        <p className="mt-6 text-center text-[12px] text-black/40">Your email stays private. Buyers only see what you put on your page.</p>
      </div>
    </main>
  );
}
