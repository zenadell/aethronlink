"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { submitBuyerReview, type ReviewState } from "./actions";

const WORDS = ["", "Poor", "Not great", "Okay", "Good", "Excellent"];

type Mine = { name: string; rating: number; text: string };

/** `mine` is the review this phone already left: the form opens with it, ready to correct. `official` is Knotfy's own page. */
export function ReviewForm({ slug, title, mine, official }: { slug: string; title: string; mine: Mine | null; official: boolean }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitBuyerReview, undefined);
  const [rating, setRating] = useState(mine?.rating ?? 0);
  // Kept in state so nothing typed is lost if the review needs a fix (the form resets after each send).
  const [name, setName] = useState(mine?.name ?? "");
  const [text, setText] = useState(mine?.text ?? "");
  if (state?.ok) return (
    <div className="py-6 text-center">
      <p className="text-[44px]" aria-hidden>🙏</p>
      <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.02em]">Thank you!</h2>
      <p className="mx-auto mt-1.5 max-w-[300px] text-[14.5px] leading-relaxed text-[var(--pg-ink-2)]">{state.edited ? `Your review on ${title}'s page is updated.` : `Your review is now on ${title}'s page.`} Made a mistake? Open this link again on this phone within 30 days to correct it.</p>
      <Link href={`/p/${slug}#reviews`} className="mx-auto mt-6 flex h-12 max-w-[280px] items-center justify-center rounded-[var(--pg-radius)] bg-[var(--pg-ink)] text-[15px] font-semibold text-[var(--pg-fade)]">See {title}&apos;s page</Link>
    </div>
  );
  return (
    <form action={action} className="space-y-5">
      <div className="text-center">
        <h1 className="text-[21px] font-semibold leading-tight tracking-[-0.025em]">{mine ? "Update your review" : official ? `How is ${title} working for you?` : `How was your order from ${title}?`}</h1>
        <p className="mt-1 text-[14px] leading-snug text-[var(--pg-muted)]">{mine ? "Fix anything that isn't right, then save." : official ? `Tell us about ${title} itself, not a shop you bought from.` : "Takes 20 seconds. Your review helps other buyers."}</p>
      </div>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="rating" value={rating} />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="text-center">
        <p className="text-[14px] font-medium text-[var(--pg-ink-2)]">Tap a star</p>
        <div className="mt-2 flex justify-center gap-1.5" role="radiogroup" aria-label="Your rating">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} star${i > 1 ? "s" : ""}`} onClick={() => setRating(i)} className="p-1 transition active:scale-90">
              <svg width="42" height="42" viewBox="0 0 24 24" aria-hidden><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill={i <= rating ? "#f5a524" : "var(--pg-line)"} /></svg>
            </button>
          ))}
        </div>
        <p className="mt-1 h-5 text-[14px] font-semibold text-[#d08a12]">{WORDS[rating]}</p>
      </div>
      <label className="block">
        <span className="text-[13.5px] font-medium text-[var(--pg-ink-2)]">Your first name</span>
        <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} placeholder="e.g. Chioma" className="mt-1.5 h-12 w-full rounded-[14px] bg-[var(--pg-soft)] text-[var(--pg-ink)] px-4 text-[16px] outline-none focus:shadow-[0_0_0_2px_var(--pg-accent)]" />
      </label>
      <label className="block">
        <span className="text-[13.5px] font-medium text-[var(--pg-ink-2)]">{official ? `Your review of ${title}` : "How was your order?"}</span>
        <textarea name="text" value={text} onChange={(e) => setText(e.target.value)} required maxLength={600} rows={4} placeholder={official ? `What do you use ${title} for? What has changed for your business?` : "What did you buy? Did it arrive on time? Would you buy again?"} className="mt-1.5 w-full rounded-[14px] bg-[var(--pg-soft)] text-[var(--pg-ink)] px-4 py-3 text-[16px] leading-relaxed outline-none focus:shadow-[0_0_0_2px_var(--pg-accent)]" />
      </label>
      {state?.error && <p className="rounded-[14px] bg-[#fff4e5] px-4 py-3 text-[14px] text-[#9a5b00]">{state.error}</p>}
      <button disabled={pending} className="h-12 w-full rounded-[var(--pg-radius)] bg-[var(--pg-ink)] text-[15.5px] font-semibold text-[var(--pg-fade)] disabled:opacity-60">{pending ? (mine ? "Saving…" : "Posting…") : mine ? "Save changes" : "Post my review"}</button>
      <p className="text-center text-[12px] leading-snug text-[var(--pg-muted)]">Your first name and review appear on {title}&apos;s page. Be honest and kind; reviews with insults or links are removed.</p>
    </form>
  );
}
