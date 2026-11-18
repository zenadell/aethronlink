"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { beginCheckout, type Method } from "@/app/dashboard/billing/actions";
import type { Interval, Tier } from "@/lib/plans";

type Plan = { tier: Tier; name: string; tagline: string; highlights: string[]; monthly: { amount: number; label: string }; yearly: { amount: number; label: string } };

const METHODS: { id: Method; name: string; sub: string; icon: React.ReactNode }[] = [
  { id: "card", name: "Card", sub: "Visa, Mastercard, Verve", icon: <path d="M3 6h18v12H3zM3 10h18M7 15h3" /> },
  { id: "transfer", name: "Bank transfer", sub: "Pay to a one-time account", icon: <path d="M4 10h16M6 10v7M10 10v7M14 10v7M18 10v7M3 20h18M12 4l8 4H4z" /> },
  { id: "ussd", name: "USSD", sub: "Dial a code on any phone", icon: <path d="M8 3h8v18H8zM11 18h2M10 7h1M13 7h1M10 10h1M13 10h1M10 13h1M13 13h1" /> },
  { id: "bank", name: "Bank account", sub: "Log in to your bank", icon: <path d="M12 3l9 5H3zM5 10v7M9 10v7M15 10v7M19 10v7M3 20h18" /> },
];
const Icon = ({ children }: { children: React.ReactNode }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>;
const Check = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

export function Checkout({ plans, initialTier, initialInterval, email, note }: { plans: Plan[]; initialTier: Tier; initialInterval: Interval; email: string; note: string | null }) {
  const router = useRouter();
  const [tier, setTier] = useState<Tier>(initialTier);
  const [interval, setInterval] = useState<Interval>(initialInterval);
  const [renew, setRenew] = useState(true);
  const [method, setMethod] = useState<Method>("card");
  const [state, setState] = useState<"idle" | "opening" | "confirming">("idle");
  const [msg, setMsg] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [, start] = useTransition();

  const plan = plans.find((p) => p.tier === tier)!;
  const p = interval === "monthly" ? plan.monthly : plan.yearly;
  const per = interval === "monthly" ? "month" : "year";
  const payMethod: Method = renew ? "card" : method;

  function pay() {
    setMsg(null);
    setState("opening");
    start(async () => {
      const r = await beginCheckout({ tier, interval, mode: renew ? "renew" : "once", method: payMethod });
      if ("redirect" in r) { router.push(r.redirect); return; }
      if ("error" in r) { setMsg({ tone: "error", text: r.error }); setState("idle"); return; }
      const { default: PaystackPop } = await import("@paystack/inline-js");
      new PaystackPop().resumeTransaction(r.accessCode, {
        onSuccess: (t) => { setState("confirming"); window.location.href = `/api/billing/callback?reference=${encodeURIComponent(t.reference || r.reference)}`; },
        onCancel: () => { setState("idle"); setMsg({ tone: "info", text: "Payment cancelled. Nothing was charged." }); },
        onError: (e) => { setState("idle"); setMsg({ tone: "error", text: e?.message || "The payment window couldn't open. Please try again." }); },
      });
    });
  }

  if (state === "confirming") {
    return (
      <div className="mx-auto grid max-w-md place-items-center py-24 text-center">
        <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-[#00c46a] border-t-transparent" />
        <h1 className="mt-6 text-ink">Confirming your payment</h1>
        <p className="mt-2 text-[14.5px] text-muted">This takes a few seconds. Please don&apos;t close this page.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1000px]">
      <Link href="/dashboard/billing" className="inline-flex items-center gap-1.5 text-[13.5px] text-muted transition hover:text-ink">← Back to plans</Link>
      <h1 className="mt-3 text-ink">Checkout</h1>

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* Order summary */}
        <section className="rounded-[22px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[15.5px] font-semibold text-ink">Your plan</h2>
            <div className="inline-flex rounded-full bg-black/[.05] p-1 text-[13px]">
              {(["monthly", "annually"] as const).map((i) => (
                <button key={i} type="button" onClick={() => setInterval(i)} className={`rounded-full px-3.5 py-1.5 transition ${interval === i ? "bg-white font-semibold text-ink shadow-sm" : "text-muted hover:text-ink"}`}>
                  {i === "monthly" ? "Monthly" : <>Yearly <span className="ml-0.5 text-[11.5px] font-semibold text-[#05663a]">2 months free</span></>}
                </button>
              ))}
            </div>
          </div>

          <div role="radiogroup" aria-label="Plan" className="mt-4 overflow-hidden rounded-[16px] shadow-[0_0_0_1px_rgba(0,0,0,.08)]">
            {plans.map((x) => {
              const on = x.tier === tier, xp = interval === "monthly" ? x.monthly : x.yearly;
              return (
                <button key={x.tier} type="button" role="radio" aria-checked={on} onClick={() => setTier(x.tier)}
                  className={`flex w-full items-center gap-3.5 border-b border-black/[.06] px-4 py-3.5 text-left transition last:border-0 ${on ? "bg-[#f3fbf6]" : "bg-white hover:bg-black/[.02]"}`}>
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${on ? "bg-[#00c46a]" : "shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.2)]"}`}>{on && <span className="h-2 w-2 rounded-full bg-white" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[14.5px] font-semibold text-ink">{x.name}{x.tier === "pro" && <span className="rounded-full bg-[#e3f9ee] px-1.5 py-px text-[10.5px] font-semibold text-[#05663a]">Popular</span>}</span>
                    <span className="block truncate text-[12.5px] text-muted">{x.tagline}</span>
                  </span>
                  <span className="text-right"><span className="block text-[15px] font-semibold tabular text-ink">{xp.label}</span><span className="block text-[11.5px] text-muted">per {per}</span></span>
                </button>
              );
            })}
          </div>

          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {plan.highlights.map((h) => <li key={h} className="flex items-start gap-2 text-[13.5px] text-ink-2"><span className="mt-0.5 text-[#00a456]"><Check /></span>{h}</li>)}
          </ul>

          <div className="mt-6 border-t border-black/[.06] pt-5">
            <p className="text-[13px] font-medium text-muted">Billing</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {([[true, "Renew automatically", "Card only. Cancel any time."], [false, "Pay once", `Just this ${per}. Any payment method.`]] as const).map(([v, t, d]) => (
                <button key={String(v)} type="button" onClick={() => setRenew(v)} className={`rounded-[14px] px-4 py-3 text-left transition ${renew === v ? "bg-white shadow-[0_0_0_2px_#00b25e]" : "bg-black/[.025] shadow-[inset_0_0_0_1px_rgba(0,0,0,.06)] hover:bg-black/[.04]"}`}>
                  <span className="block text-[14px] font-medium text-ink">{t}</span>
                  <span className="block text-[12.5px] text-muted">{d}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Payment */}
        <section className="h-fit rounded-[22px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)] sm:p-6 lg:sticky lg:top-24">
          <h2 className="text-[15.5px] font-semibold text-ink">Pay with</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {METHODS.map((m) => {
              const off = renew && m.id !== "card", on = payMethod === m.id;
              return (
                <button key={m.id} type="button" disabled={off} onClick={() => setMethod(m.id)}
                  className={`rounded-[14px] p-3 text-left transition ${on ? "bg-[#f3fbf6] shadow-[0_0_0_2px_#00b25e]" : "shadow-[inset_0_0_0_1px_rgba(0,0,0,.09)] hover:shadow-[inset_0_0_0_1px_rgba(0,0,0,.2)]"} ${off ? "cursor-not-allowed opacity-40" : ""}`}>
                  <span className={on ? "text-[#05663a]" : "text-ink-2"}><Icon>{m.icon}</Icon></span>
                  <span className="mt-2 block text-[13.5px] font-medium text-ink">{m.name}</span>
                  <span className="block text-[11.5px] leading-tight text-muted">{m.sub}</span>
                </button>
              );
            })}
          </div>
          {renew && <p className="mt-2 text-[12px] text-muted">Auto-renew charges a saved card. Choose &quot;Pay once&quot; to use transfer or USSD.</p>}

          <dl className="mt-6 space-y-2 border-t border-black/[.06] pt-5 text-[14px]">
            <div className="flex justify-between text-ink-2"><dt>{plan.name} · {interval === "monthly" ? "Monthly" : "Yearly"}</dt><dd className="tabular">{p.label}</dd></div>
            <div className="flex justify-between text-[16px] font-semibold text-ink"><dt>Due today</dt><dd className="tabular">{p.label}</dd></div>
            {renew && <p className="text-[12.5px] text-muted">Then {p.label} every {per} until you cancel.</p>}
          </dl>
          {note && <p className="mt-3 rounded-[12px] bg-[#f3fbf6] px-3 py-2.5 text-[12.5px] leading-snug text-[#05663a]">{note}</p>}

          {msg && <p role="alert" className={`mt-4 rounded-[12px] px-3 py-2.5 text-[13px] ${msg.tone === "error" ? "bg-danger-soft text-danger" : "bg-black/[.04] text-ink-2"}`}>{msg.text}</p>}

          <button type="button" onClick={pay} disabled={state !== "idle"} className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#00c46a] text-[15.5px] font-semibold text-[#06140c] shadow-[0_10px_24px_-12px_rgba(0,160,85,.9)] transition hover:bg-[#00b862] active:scale-[.99] disabled:opacity-60">
            {state === "opening" ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-[#06140c] border-t-transparent" /> Opening secure payment…</> : `Pay ${p.label}`}
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[12px] text-muted">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            Secured by Paystack. Knotfy never sees your card number.
          </p>
          <p className="mt-1 text-center text-[12px] text-faint">Receipt goes to {email}</p>
        </section>
      </div>
    </div>
  );
}
