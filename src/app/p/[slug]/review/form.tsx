"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { submitBuyerReview, type ReviewState } from "./actions";

const WORDS = ["", "Poor", "Not great", "Okay", "Good", "Excellent"];

export function ReviewForm({ slug, title }: { slug: string; title: string }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitBuyerReview, undefined);
  const [rating, setRating] = useState(0);
  // Kept in state so nothing typed is lost if the review needs a fix (the form resets after each send).
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  if (state?.ok) return (
    <div className="py-6 text-center">
      <p className="text-[44px]" aria-hidden>🙏</p>
      <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.02em]">Thank you!</h2>
      <p className="mx-auto mt-1.5 max-w-[300px] text-[14.5px] leading-relaxed text-black/60">Your review is now on {title}&apos;s page. It helps other buyers shop with confidence.</p>
      <Link href={`/p/${slug}#reviews`} className="mx-auto mt-6 flex h-12 max-w-[280px] items-center justify-center rounded-full bg-[#0b1a12] text-[15px] font-semibold text-white">See {title}&apos;s page</Link>
    </div>
  );
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="rating" value={rating} />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="text-center">
        <p className="text-[14px] font-medium text-black/60">Tap a star</p>
        <div className="mt-2 flex justify-center gap-1.5" role="radiogroup" aria-label="Your rating">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} star${i > 1 ? "s" : ""}`} onClick={() => setRating(i)} className="p-1 transition active:scale-90">
              <svg width="42" height="42" viewBox="0 0 24 24" aria-hidden><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill={i <= rating ? "#f5a524" : "#e4e4df"} /></svg>
            </button>
          ))}
        </div>
        <p className="mt-1 h-5 text-[14px] font-semibold text-[#b26b00]">{WORDS[rating]}</p>
      </div>
      <label className="block">
        <span className="text-[13.5px] font-medium text-black/70">Your first name</span>
        <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} placeholder="e.g. Chioma" className="mt-1.5 h-12 w-full rounded-[14px] bg-black/[.04] px-4 text-[16px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_#0a9f5c]" />
      </label>
      <label className="block">
        <span className="text-[13.5px] font-medium text-black/70">How was your order?</span>
        <textarea name="text" value={text} onChange={(e) => setText(e.target.value)} required maxLength={600} rows={4} placeholder="What did you buy? Did it arrive on time? Would you buy again?" className="mt-1.5 w-full rounded-[14px] bg-black/[.04] px-4 py-3 text-[16px] leading-relaxed outline-none focus:bg-white focus:shadow-[0_0_0_2px_#0a9f5c]" />
      </label>
      {state?.error && <p className="rounded-[14px] bg-[#fff4e5] px-4 py-3 text-[14px] text-[#9a5b00]">{state.error}</p>}
      <button disabled={pending} className="h-12 w-full rounded-full bg-[#0b1a12] text-[15.5px] font-semibold text-white disabled:opacity-60">{pending ? "Posting…" : "Post my review"}</button>
      <p className="text-center text-[12px] leading-snug text-black/45">Your first name and review appear on {title}&apos;s Knotfy page. Be honest and kind; reviews with insults or links are removed.</p>
    </form>
  );
}
