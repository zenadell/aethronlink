"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { TIER_INFO, TIERS, price, type Interval, type Tier } from "@/lib/plans";
import { startCheckout } from "@/app/dashboard/billing/actions";

function PayButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="flex h-[52px] w-full items-center justify-center rounded-full bg-[#00c46a] text-[15.5px] font-semibold text-[#06140c] shadow-[0_10px_24px_-12px_rgba(0,160,85,.9)] transition hover:bg-[#00b862] active:scale-[.99] disabled:opacity-60">
      {pending ? "Opening Paystack…" : label}
    </button>
  );
}

/** Pick a plan (Starter / Pro / Business), a period (monthly / yearly) and whether it renews. */
export function PlanPicker({ current, paid }: { current: Tier | null; paid: boolean }) {
  const [tier, setTier] = useState<Tier>(current ?? "pro");
  const [interval, setInterval] = useState<Interval>("monthly");
  const [mode, setMode] = useState<"renew" | "once">("renew");
  const p = price(tier, interval);
  const same = paid && current === tier;
  return (
    <form action={startCheckout} className="space-y-5">
      <input type="hidden" name="tier" value={tier} />
      <input type="hidden" name="interval" value={interval} />

      <div className="flex justify-center">
        <div className="inline-flex rounded-full bg-black/[.05] p-1 text-[13.5px]">
          {(["monthly", "annually"] as const).map((i) => (
            <button type="button" key={i} onClick={() => setInterval(i)} className={`rounded-full px-4 py-1.5 transition ${interval === i ? "bg-white font-semibold text-ink shadow-sm" : "text-muted hover:text-ink"}`}>
              {i === "monthly" ? "Monthly" : <>Yearly <span className="ml-1 rounded-full bg-[#e3f9ee] px-1.5 py-0.5 text-[11px] font-semibold text-[#05663a]">2 months free</span></>}
            </button>
          ))}
        </div>
      </div>

      <fieldset className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <legend className="sr-only">Plan</legend>
        {TIERS.map((t) => {
          const x = price(t, interval), info = TIER_INFO[t], on = tier === t;
          return (
            <label key={t} className={`relative flex cursor-pointer flex-col rounded-[22px] bg-white p-5 transition ${on ? "shadow-[0_0_0_2px_#00b25e,0_14px_34px_-16px_rgba(0,160,85,.55)]" : "shadow-[0_0_0_1px_rgba(0,0,0,.08)] hover:shadow-[0_0_0_1px_rgba(0,0,0,.18)]"}`}>
              <input type="radio" name="tierPick" checked={on} onChange={() => setTier(t)} className="sr-only" />
              <div className="flex items-center justify-between">
                <p className="text-[15px] font-semibold text-ink">{info.name}</p>
                {t === "pro" && <span className="rounded-full bg-[#e3f9ee] px-2 py-0.5 text-[11px] font-semibold text-[#05663a]">Most popular</span>}
                {current === t && paid && <span className="rounded-full bg-black/[.06] px-2 py-0.5 text-[11px] font-semibold text-ink-2">Current</span>}
              </div>
              <p className="mt-0.5 text-[12.5px] text-muted">{info.tagline}</p>
              <p className="mt-3 text-[28px] font-semibold tracking-[-0.03em] tabular text-ink">{x.label}<span className="text-[13px] font-normal text-muted"> /{x.per}</span></p>
              {interval === "annually" && <p className="text-[12px] text-[#05663a]">{price(t, "monthly").label} a month, billed yearly as 10 months</p>}
              <ul className="mt-3 space-y-1.5 text-[13px] text-ink-2">
                {info.highlights.map((h) => <li key={h} className="flex gap-2"><span className="mt-[3px] grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full bg-[#00c46a] text-[9px] font-bold text-white">✓</span>{h}</li>)}
              </ul>
            </label>
          );
        })}
      </fieldset>

      <div className="grid grid-cols-1 gap-2 rounded-2xl bg-sunken p-1.5 sm:grid-cols-2">
        {([["renew", "Renew automatically", "Cancel any time. Your links never pause."], ["once", "Pay once, no auto-charge", `Just this ${p.per}. Renew whenever you like.`]] as const).map(([m, t, d]) => (
          <label key={m} className={`cursor-pointer rounded-xl px-4 py-3 transition ${mode === m ? "bg-white shadow-[0_0_0_1px_rgba(0,0,0,.05),0_1px_3px_rgba(0,0,0,.08)]" : "hover:bg-white/50"}`}>
            <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />
            <p className="text-sm font-medium">{t}</p>
            <p className="text-xs text-muted">{d}</p>
          </label>
        ))}
      </div>

      <PayButton label={`${same ? "Add time:" : "Pay"} ${p.label} for ${TIER_INFO[tier].name}`} />
      <p className="text-center text-xs text-muted">
        Card, bank transfer or USSD, processed by Paystack. We never see your card details.
        {paid && !same && " Switching plans takes effect now, and your remaining time carries over."}
        {same && " Extra time is added on top of your current period."}
      </p>
    </form>
  );
}
