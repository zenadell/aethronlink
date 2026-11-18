"use client";
import { useActionState, useState } from "react";
import { snoozeReview, submitReview, type FormState } from "@/app/dashboard/actions";

/** "How's Knotfy working for you?" Stars and a short quote; approved reviews appear on the website. */
export function ReviewPrompt({ name, business, existing, compact = false }: { name: string; business: string; existing?: { rating: number; quote: string } | null; compact?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitReview, undefined);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  if (state?.ok) return <div className="rounded-[20px] bg-[#e9f9ef] px-5 py-4 text-[14px] text-[#05663a]"><b>Thank you!</b> {state.ok}</div>;
  return (
    <form action={action} className={compact ? "" : "rounded-[20px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)] sm:p-6"}>
      {!compact && <><p className="text-[15.5px] font-semibold text-ink">How&apos;s Knotfy working for you?</p><p className="mt-0.5 text-[13px] text-muted">Your words help other sellers decide. We may show your review on our website.</p></>}
      <input type="hidden" name="rating" value={rating} />
      <div className="mt-3 flex gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} star${i > 1 ? "s" : ""}`} onClick={() => setRating(i)} onMouseEnter={() => setHover(i)} className="p-0.5">
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill={i <= (hover || rating) ? "#f5a524" : "#e4e4df"} /></svg>
          </button>
        ))}
      </div>
      <textarea name="quote" rows={3} maxLength={400} defaultValue={existing?.quote} placeholder="What has changed since you started using Knotfy?" className="mt-3 block w-full resize-none rounded-[14px] bg-white px-4 py-3 text-[15px] text-ink shadow-[0_0_0_1px_rgba(0,0,0,.1)] outline-none placeholder:text-faint focus:shadow-[0_0_0_2px_#00b25e]" />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <input name="name" defaultValue={name} placeholder="Your name" className="h-10 rounded-[12px] px-3 text-[14px] shadow-[0_0_0_1px_rgba(0,0,0,.1)] outline-none focus:shadow-[0_0_0_2px_#00b25e]" />
        <input name="business" defaultValue={business} placeholder="Business name" className="h-10 rounded-[12px] px-3 text-[14px] shadow-[0_0_0_1px_rgba(0,0,0,.1)] outline-none focus:shadow-[0_0_0_2px_#00b25e]" />
      </div>
      {state?.error && <p role="alert" className="mt-2 text-[13px] text-danger">{state.error}</p>}
      <div className="mt-3 flex items-center gap-2">
        <button disabled={pending} className="h-10 rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white transition hover:bg-black disabled:opacity-60">{pending ? "Sending…" : existing ? "Update review" : "Send review"}</button>
        {!compact && !existing && <button formAction={snoozeReview} className="h-10 rounded-full px-3 text-[13px] text-muted hover:text-ink">Not now</button>}
      </div>
    </form>
  );
}
