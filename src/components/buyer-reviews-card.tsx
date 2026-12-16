import { CopyButton } from "./copy";
import { Stars } from "./marketing/reviews";
import { reportBuyerReview } from "@/app/dashboard/review-actions";
import type { ReviewSummary } from "@/lib/buyer-reviews";

/**
 * Profile → "Reviews from your buyers": ask a happy buyer for a review in one tap (WhatsApp message
 * with the link), see what buyers wrote, and report a fake or abusive one to the Knotfy team.
 */
export function BuyerReviewsCard({ title, reviewUrl, rv, official = false }: { title: string; reviewUrl: string; rv: ReviewSummary; official?: boolean }) {
  const ask = official ? `Hi! 🙏 You use ${title} for your business. How has ${title} been for you? Please leave a quick review about ${title} itself (it takes 20 seconds): ${reviewUrl}` : `Thank you for buying from ${title}! 🙏 If you're happy with your order, please leave a quick review (it takes 20 seconds): ${reviewUrl}`;
  return (
    <section id="guide-reviews" className="scroll-mt-28 rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[15.5px] font-semibold">Reviews from your buyers</p>
          <p className="mt-0.5 text-[13.5px] leading-snug text-muted">New buyers trust what other buyers say. After a sale, send this to your buyer on WhatsApp.</p>
        </div>
        {rv.count > 0 && <div className="shrink-0 text-right"><p className="text-[22px] font-semibold leading-none">{rv.avg.toFixed(1)}</p><Stars value={rv.avg} size={12} /><p className="text-[11.5px] text-muted">{rv.count} {rv.count === 1 ? "review" : "reviews"}</p></div>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(ask)}`} target="_blank" rel="noreferrer" className="flex h-11 items-center gap-2 rounded-full bg-[#0a9f5c] px-4 text-[14px] font-semibold text-white">Ask a buyer on WhatsApp</a>
        <CopyButton text={reviewUrl} label="Copy review link" className="h-11 rounded-full bg-black/[.05] px-4 text-[14px] font-medium" />
      </div>
      {rv.items.length > 0 && (
        <ul className="mt-5 divide-y divide-black/[.06]">
          {rv.items.slice(0, 10).map((r) => (
            <li key={r.id} className="py-3">
              <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-[14px] font-semibold">{r.name}<Stars value={r.rating} size={12} /></span><span className="text-[12px] text-muted">{r.date}{r.edited ? " · Edited" : ""}</span></div>
              <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{r.text}</p>
              {r.status === "reported" ? <p className="mt-1 text-[12px] text-[#9a5b00]">Reported. The Knotfy team is checking it.</p> : (
                <form action={reportBuyerReview} className="mt-1"><input type="hidden" name="id" value={r.id} />
                  <details><summary className="cursor-pointer list-none text-[12px] text-muted underline-offset-2 hover:underline">Something wrong with this review?</summary>
                    <p className="mt-1.5 text-[12px] leading-snug text-muted">Your buyer can correct it for 30 days: ask them to open your review link again on the same phone. Or tell the Knotfy team:</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button name="reason" value="mistake" className="h-8 rounded-full bg-black/[.05] px-3 text-[12px] font-medium">Posted by mistake</button>
                      <button name="reason" value="fake" className="h-8 rounded-full bg-black/[.05] px-3 text-[12px] font-medium">Fake or abusive</button>
                    </div>
                  </details></form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
