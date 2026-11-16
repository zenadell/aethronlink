"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { PRICES, type Interval } from "@/lib/plans";
import { startCheckout } from "@/app/dashboard/billing/actions";

function PayButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="flex h-12 w-full items-center justify-center rounded-full bg-brand text-[15px] font-semibold text-white shadow-[0_8px_24px_-8px_rgba(10,159,92,.55)] transition hover:bg-brand-ink active:scale-[.99] disabled:opacity-60">
      {pending ? "Opening Paystack…" : label}
    </button>
  );
}

export function PlanPicker({ isSeller }: { isSeller: boolean }) {
  const [interval, setInterval] = useState<Interval>("monthly");
  const [mode, setMode] = useState<"renew" | "once">("renew");
  const p = PRICES[interval];
  return (
    <form action={startCheckout} className="space-y-5">
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="sr-only">Billing period</legend>
        {(Object.keys(PRICES) as Interval[]).map((i) => {
          const x = PRICES[i];
          return (
            <label key={i} className={`relative cursor-pointer rounded-2xl border p-4 transition ${interval === i ? "border-transparent bg-white shadow-[0_0_0_2px_var(--brand),0_10px_30px_-12px_rgba(10,159,92,.4)]" : "border-transparent bg-white shadow-[0_0_0_1px_rgba(0,0,0,.08)] hover:shadow-[0_0_0_1px_rgba(0,0,0,.16)]"}`}>
              <input type="radio" name="interval" value={i} checked={interval === i} onChange={() => setInterval(i)} className="sr-only" />
              <p className="text-[13px] capitalize text-muted">{i === "annually" ? "Yearly" : i}</p>
              <p className="font-display mt-1 text-2xl font-semibold tabular">{x.label}<span className="text-sm font-normal text-muted"> /{x.per}</span></p>
              {x.note && <p className={`mt-1 text-xs ${i === "annually" ? "font-medium text-brand" : "text-muted"}`}>{x.note}</p>}
            </label>
          );
        })}
      </fieldset>

      <div className="grid gap-2 rounded-2xl bg-sunken p-1.5 sm:grid-cols-2">
        {([["renew", "Renew automatically", "Cancel any time. Access never lapses."], ["once", "Pay once, no auto-charge", `Just this ${p.per}. Renew whenever you like.`]] as const).map(([m, t, d]) => (
          <label key={m} className={`cursor-pointer rounded-xl px-4 py-3 transition ${mode === m ? "bg-white shadow-[0_0_0_1px_rgba(0,0,0,.05),0_1px_3px_rgba(0,0,0,.08)]" : "hover:bg-white/50"}`}>
            <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />
            <p className="text-sm font-medium">{t}</p>
            <p className="text-xs text-muted">{d}</p>
          </label>
        ))}
      </div>

      <PayButton label={`${isSeller ? "Add" : "Pay"} ${p.label} with Paystack`} />
      <p className="text-center text-xs text-muted">Card, bank transfer or USSD. Payments are processed by Paystack; we never see your card details.{isSeller && " Extra time is added on top of your current period."}</p>
    </form>
  );
}
