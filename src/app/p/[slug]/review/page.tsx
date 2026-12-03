import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Avatar } from "@/components/avatar";
import { ReviewForm } from "./form";
import { featureOn } from "@/lib/features";
import { getUserId } from "@/lib/auth";

async function reviewsOpen() {
  if (await featureOn("buyerReviews")) return true;
  const id = await getUserId();
  return !!id && (await db.user.findUnique({ where: { id }, select: { role: true } }))?.role === "admin";
}

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const l = await db.link.findUnique({ where: { slug }, select: { title: true } });
  return { title: l ? `Review ${l.title}` : "Review", robots: { index: false } };
}

/** Where a buyer leaves a review: the seller sends this link on WhatsApp after a sale. */
export default async function ReviewPage({ params }: P) {
  const { slug } = await params;
  const link = await db.link.findUnique({ where: { slug }, select: { title: true, status: true, photos: { where: { kind: "logo" }, select: { id: true }, take: 1 } } });
  if (!link || link.status !== "active" || !(await reviewsOpen())) notFound();
  const logo = link.photos[0]?.id;
  return (
    <main className="min-h-dvh bg-[#f5f5f7] px-4 py-8 text-[#111]">
      <div className="mx-auto max-w-[440px]">
        <div className="text-center">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/photo/${logo}`} alt="" className="mx-auto h-16 w-16 rounded-full object-cover shadow-[0_0_0_3px_#fff,0_8px_20px_-8px_rgba(0,0,0,.3)]" />
          ) : <div className="mx-auto w-fit"><Avatar name={link.title} size={64} /></div>}
          <h1 className="mt-3 text-[24px] font-semibold leading-tight tracking-[-0.03em]">How was your order from {link.title}?</h1>
          <p className="mt-1 text-[14.5px] text-black/55">Takes 20 seconds. Your review helps other buyers.</p>
        </div>
        <div className="mt-6 rounded-[26px] bg-white p-5 shadow-[0_0_0_1px_rgba(0,0,0,.05),0_20px_50px_-30px_rgba(0,0,0,.3)] sm:p-6">
          <ReviewForm slug={slug} title={link.title} />
        </div>
      </div>
    </main>
  );
}
