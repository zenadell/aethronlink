"use client";
import Link from "next/link";
import { useState } from "react";
import type { Interval, Tier } from "@/lib/plans";

type Plan = { tier: Tier; name: string; tagline: string; highlights: string[]; monthly: { label: string }; yearly: { label: string } };

/** Three plan cards, each with its own button into checkout. */
export function PlanCards({ plans, current, trying }: { plans: Plan[]; current: Tier | null; trying: boolean }) {
  const [interval, setInterval] = useState<Interval>("monthly");
  return (
    <section id="plans">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">{current ? "Change plan" : "Choose a plan"}</h2>
          <p className="mt-0.5 text-[13.5px] text-muted">One extra sale a month usually covers it.</p>
        </div>
        <div className="inline-flex rounded-full bg-black/[.05] p-1 text-[13px]">
          {(["monthly", "annually"] as const).map((i) => (
            <button key={i} type="button" onClick={() => setInterval(i)} className={`rounded-full px-3.5 py-1.5 transition ${interval === i ? "bg-white font-semibold text-ink shadow-sm" : "text-muted hover:text-ink"}`}>
              {i === "monthly" ? "Monthly" : <>Yearly <span className="ml-0.5 text-[11.5px] font-semibold text-[#05663a]">2 months free</span></>}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
        {plans.map((p) => {
          const x = interval === "monthly" ? p.monthly : p.yearly;
          const isCurrent = current === p.tier, featured = p.tier === "pro";
          return (
            <div key={p.tier} className={`flex flex-col rounded-[22px] bg-white p-5 sm:p-6 ${featured ? "shadow-[0_0_0_2px_#00b25e,0_18px_40px_-24px_rgba(0,160,85,.6)]" : "shadow-[0_0_0_1px_rgba(17,24,20,.08)]"}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[15px] font-semibold text-ink">{p.name}</p>
                {isCurrent ? <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">Current</span>
                  : featured ? <span className="rounded-full bg-[#e3f9ee] px-2 py-0.5 text-[11px] font-semibold text-[#05663a]">{trying ? "You're trying this" : "Most popular"}</span> : null}
              </div>
              <p className="mt-0.5 text-[13px] text-muted">{p.tagline}</p>
              <p className="mt-5 flex items-baseline gap-1"><span className="text-[32px] font-semibold leading-none tracking-[-0.035em] tabular text-ink">{x.label}</span><span className="text-[13px] text-muted">/{interval === "monthly" ? "month" : "year"}</span></p>
              <p className="mt-1 h-4 text-[12px] text-[#05663a]">{interval === "annually" ? `${p.monthly.label}/month, billed yearly` : ""}</p>
              <ul className="mt-4 flex-1 space-y-2">
                {p.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2 text-[13.5px] text-ink-2">
                    <svg className="mt-0.5 shrink-0 text-[#00a456]" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{h}
                  </li>
                ))}
              </ul>
              <Link href={`/dashboard/checkout?tier=${p.tier}&interval=${interval}`}
                className={`mt-6 flex h-11 items-center justify-center rounded-full text-[14px] font-semibold transition ${featured && !isCurrent ? "bg-[#00c46a] text-[#06140c] hover:bg-[#00b862]" : "bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.12)] hover:shadow-[0_0_0_1px_rgba(0,0,0,.25)]"}`}>
                {isCurrent ? "Add more time" : current ? `Switch to ${p.name}` : `Choose ${p.name}`}
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
