"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { requestFeatured } from "@/app/dashboard/featured-actions";

/** Promote → "Get featured on knotfy.com" (Pro and Business). */
export function FeaturedRequestCard({ state, eligible, endsAt }: { state: "none" | "pending" | "live"; eligible: boolean; endsAt?: string }) {
  const [now, setNow] = useState(state);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  return (
    <section className="overflow-hidden rounded-[26px] bg-[radial-gradient(120%_120%_at_0%_0%,#e7fbef_0%,#f5f7ff_60%,#ffffff_100%)] p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:p-7">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#0a9f5c]">Featured on Knotfy</p>
      <h2 className="mt-1.5 text-[22px] font-semibold leading-tight tracking-[-0.02em]">{now === "live" ? "You're on the knotfy.com home page" : "Put your page in front of every visitor to knotfy.com"}</h2>
      <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-ink-2">
        {now === "live" ? `Your cover, profile picture and products are showing to everyone who visits knotfy.com${endsAt ? ` until ${endsAt}` : ""}. Every visitor who taps it lands on your page.`
          : now === "pending" ? "Your request is with the Knotfy team. We'll message you the moment your page goes live on the home page."
          : "Featured pages appear right at the top of knotfy.com for a week, with your cover, your products and a tap straight to your page."}
      </p>
      {now === "none" && (eligible ? (
        <button type="button" disabled={busy} onClick={() => start(async () => { const r: { ok?: string; error?: string; go?: string } = await requestFeatured().catch(() => ({ error: "Couldn't reach Knotfy. Try again." })); if (r.go) { setMsg(r.ok ?? null); router.push(r.go); } else if (r.ok) { setNow("pending"); setMsg(r.ok); } else setMsg(r.error ?? null); })}
          className="mt-4 h-11 rounded-full bg-ink px-5 text-[14px] font-semibold text-white disabled:opacity-60">{busy ? "Sending…" : "Get featured"}</button>
      ) : (
        <Link href="/dashboard/billing" className="mt-4 inline-flex h-11 items-center rounded-full bg-ink px-5 text-[14px] font-semibold text-white">Available on Pro and Business</Link>
      ))}
      {msg && <p className="mt-3 text-[13px] text-muted">{msg}</p>}
    </section>
  );
}
