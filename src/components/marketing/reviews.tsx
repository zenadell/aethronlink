import { publicReviews, MIN_REVIEWS_TO_SHOW } from "@/lib/reviews";
import Link from "next/link";
import { Reveal } from "@/components/motion";

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill={i <= Math.round(value) ? "#f5a524" : "rgba(140,140,135,.32)"} /></svg>
      ))}
    </span>
  );
}

/** Real, approved reviews only. Hidden until there are enough to be worth showing. */
export async function ReviewsSection() {
  const { reviews, average, count } = await publicReviews().catch(() => ({ reviews: [], average: 0, count: 0 }));
  const write = (
    <Link href="/dashboard/settings#review" className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[15px] font-semibold text-white transition hover:bg-black">Write a review</Link>
  );
  // No reviews yet: a quiet invitation for sellers to leave the first one.
  if (count < MIN_REVIEWS_TO_SHOW) return (
    <section className="py-16 sm:py-20">
      <Reveal className="mx-auto max-w-xl px-5 text-center">
        <Stars value={5} size={20} />
        <h2 className="mt-4 text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[40px]">Selling with Knotfy?</h2>
        <p className="mt-3 text-[16.5px] text-muted">Tell other sellers what changed for you. Your review shows here once we&apos;ve read it.</p>
        <div className="mt-6">{write}</div>
      </Reveal>
    </section>
  );
  return (
    <section className="bg-[#f5f5f7] py-24 sm:py-32">
      <div className="mx-auto max-w-[1180px] px-4 sm:px-8">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className="flex items-center justify-center gap-3"><Stars value={average} size={22} /><span className="text-[17px] font-semibold tabular text-ink">{average.toFixed(1)}</span></div>
          <h2 className="mt-4 text-[40px] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-[60px]">Sellers say it pays for itself.</h2>
          <p className="mt-4 text-[17px] text-muted">From {count} review{count === 1 ? "" : "s"} by sellers using Knotfy.</p>
        </Reveal>
        <div className="mt-14 columns-1 gap-4 md:columns-2 lg:columns-3">
          {reviews.slice(0, 9).map((r) => (
            <figure key={r.id} className="mb-4 break-inside-avoid rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
              <Stars value={r.rating} />
              <blockquote className="mt-3 text-[16px] leading-relaxed text-ink">&ldquo;{r.quote}&rdquo;</blockquote>
              <figcaption className="mt-4 text-[13.5px]"><span className="font-semibold text-ink">{r.name}</span>{(r.business || r.city) && <span className="text-muted"> · {[r.business, r.city].filter(Boolean).join(", ")}</span>}</figcaption>
            </figure>
          ))}
        </div>
        <div className="mt-10 text-center">{write}</div>
      </div>
    </section>
  );
}
