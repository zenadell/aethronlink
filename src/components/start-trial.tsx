"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { beginCardTrial, startQuickTrial } from "@/app/dashboard/billing/actions";
import type { Interval, Tier } from "@/lib/plans";

type Plan = { tier: Tier; name: string; monthly: string; yearly: string };
const Check = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

/** Right after the first link: start the 7-day trial with a card (charged only when it ends), or a short trial without one. */
export function StartTrial({ plans, linkId, host, chargeOn, trialDays, quickDays, onQuickTrial, error }: {
  plans: Plan[]; linkId: string; host: string; chargeOn: string; trialDays: number; quickDays: number; onQuickTrial: boolean; error: string | null;
}) {
  const router = useRouter();
  const [tier, setTier] = useState<Tier>("pro");
  const [interval, setInterval] = useState<Interval>("monthly");
  const [busy, setBusy] = useState<"idle" | "opening" | "confirming">("idle");
  const [msg, setMsg] = useState<string | null>(error);
  const [, start] = useTransition();
  const plan = plans.find((p) => p.tier === tier)!;
  const amount = interval === "monthly" ? plan.monthly : plan.yearly;
  const per = interval === "monthly" ? "month" : "year";

  function go() {
    setMsg(null); setBusy("opening");
    start(async () => {
      const r = await beginCardTrial({ tier, interval });
      if ("redirect" in r) { router.push(r.redirect); return; }
      if ("error" in r) { setMsg(r.error); setBusy("idle"); return; }
      const { default: PaystackPop } = await import("@paystack/inline-js");
      new PaystackPop().resumeTransaction(r.accessCode, {
        onSuccess: (t) => { setBusy("confirming"); window.location.href = `/api/billing/callback?reference=${encodeURIComponent(t.reference || r.reference)}`; },
        onCancel: () => { setBusy("idle"); setMsg("No card added yet. You can try again, or start the short trial without a card."); },
        onError: (e) => { setBusy("idle"); setMsg(e?.message || "The card window couldn't open. Please try again."); },
      });
    });
  }

  if (busy === "confirming") {
    return (
      <div className="mx-auto grid max-w-md place-items-center py-24 text-center">
        <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-[#00c46a] border-t-transparent" />
        <h1 className="mt-6 text-ink">Starting your free trial</h1>
        <p className="mt-2 text-[14.5px] text-muted">Saving your card and refunding the ₦50 check. One moment.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[560px]">
      <div className="text-center">
        <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-[#e3f9ee] text-[#05663a]"><Check /></span>
        <p className="text-[13.5px] text-muted">Your link is ready: <span className="font-medium text-ink">{host}</span></p>
        <h1 className="mt-1.5 text-ink">Start your {trialDays}-day free trial</h1>
        <p className="mx-auto mt-2 max-w-[440px] text-[14.5px] leading-relaxed text-muted">Every Pro feature, free for {trialDays} days. Add a card so your links keep working when the trial ends. You can cancel any time.</p>
      </div>

      <section className="mt-7 rounded-[22px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px] font-semibold text-ink">After your trial</p>
          <div className="inline-flex rounded-full bg-black/[.05] p-1 text-[12.5px]">
            {(["monthly", "annually"] as const).map((i) => (
              <button key={i} type="button" onClick={() => setInterval(i)} className={`rounded-full px-3 py-1 transition ${interval === i ? "bg-white font-semibold text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{i === "monthly" ? "Monthly" : "Yearly · 2 months free"}</button>
            ))}
          </div>
        </div>
        <div role="radiogroup" aria-label="Plan after the trial" className="mt-3 grid grid-cols-3 gap-2">
          {plans.map((p) => {
            const on = p.tier === tier;
            return (
              <button key={p.tier} type="button" role="radio" aria-checked={on} onClick={() => setTier(p.tier)}
                className={`rounded-[14px] px-3 py-3 text-left transition ${on ? "bg-[#f3fbf6] shadow-[0_0_0_2px_#00b25e]" : "shadow-[inset_0_0_0_1px_rgba(0,0,0,.09)] hover:shadow-[inset_0_0_0_1px_rgba(0,0,0,.2)]"}`}>
                <span className="block text-[13.5px] font-semibold text-ink">{p.name}</span>
                <span className="block text-[12.5px] tabular text-muted">{interval === "monthly" ? p.monthly : p.yearly}/{per === "month" ? "mo" : "yr"}</span>
              </button>
            );
          })}
        </div>

        <ol className="mt-5 space-y-3 border-t border-black/[.06] pt-5 text-[13.5px]">
          <li className="flex items-start gap-3"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#00c46a] text-[11px] font-bold text-[#06140c]">1</span><span><b className="font-semibold text-ink">Today: ₦0.</b> <span className="text-muted">We check your card with ₦50 and refund it straight away.</span></span></li>
          <li className="flex items-start gap-3"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-black/[.06] text-[11px] font-bold text-ink">2</span><span><b className="font-semibold text-ink">2 days before:</b> <span className="text-muted">we email you a reminder.</span></span></li>
          <li className="flex items-start gap-3"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-black/[.06] text-[11px] font-bold text-ink">3</span><span><b className="font-semibold text-ink">{chargeOn}: {amount}</b> <span className="text-muted">for {plan.name}, then every {per}. Cancel before then and you pay nothing.</span></span></li>
        </ol>

        {msg && <p role="alert" className="mt-4 rounded-[12px] bg-danger-soft px-3 py-2.5 text-[13px] text-danger">{msg}</p>}

        <button type="button" onClick={go} disabled={busy !== "idle"} className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#00c46a] text-[15.5px] font-semibold text-[#06140c] shadow-[0_10px_24px_-12px_rgba(0,160,85,.9)] transition hover:bg-[#00b862] active:scale-[.99] disabled:opacity-60">
          {busy === "opening" ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-[#06140c] border-t-transparent" /> Opening secure card form…</> : "Add card and start free trial"}
        </button>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-muted">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          Secured by Paystack. Knotfy never sees your card number.
        </p>
      </section>

      {!onQuickTrial && (
        <form action={startQuickTrial} className="mt-5 text-center">
          <input type="hidden" name="link" value={linkId} />
          <p className="text-[13px] text-muted">No card, or prefer to pay by transfer?</p>
          <button className="mt-1 text-[13.5px] font-semibold text-ink underline-offset-4 hover:underline">Start a {quickDays}-day trial without a card</button>
        </form>
      )}
    </div>
  );
}
