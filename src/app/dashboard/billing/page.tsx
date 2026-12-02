import { requireUser } from "@/lib/auth";
import { UrlSheet } from "@/components/status-sheet";
import { db } from "@/lib/db";
import { access, DAYS, GRACE_DAYS, isInterval, isTier, limitsFor, price, RESERVE_DAYS, TIER_INFO, TIERS, TRIAL_DAYS, tierName, type Tier, highlightsFor } from "@/lib/plans";
import { featureOn } from "@/lib/features";
import { fmtMoney } from "@/lib/money";
import { mockBilling } from "@/lib/paystack";
import { PlanCards } from "@/components/plan-cards";
import { GoogleReviewOptIn } from "@/components/google-review-optin";
import { cancelRenewal, updateCard } from "./actions";
import { aiQuota } from "@/lib/ai";

export const metadata = { title: "Plan & billing · Knotfy" };

const ERRORS: Record<string, string> = {
  config: "Payments aren't set up on this server yet. Add the Paystack keys (see README).",
  paystack: "Paystack didn't respond. Nothing was charged. Please try again.",
  verify: "We couldn't confirm that payment. If you were charged, it'll be applied automatically within a few minutes.",
  unpaid: "That payment didn't go through. Nothing was charged.",
  plan: "Choose a plan to continue.",
};

const ALWAYS: string[] = [
  "Ref codes on every chat, app-opening redirect, QR codes, ban switch",
  "Picture previews on WhatsApp, Instagram and X",
  "Boost campaigns (paid separately, from ₦5,000)",
];

const fmtDate = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

function Meter({ label, used, limit, note }: { label: string; used: number; limit: number; note?: string }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[13px]"><span className="text-muted">{label}</span><span className="tabular text-ink"><b className="font-semibold">{used.toLocaleString()}</b> <span className="text-muted">of {limit.toLocaleString()}</span></span></div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[.06]"><div className={`h-full rounded-full ${pct >= 90 ? "bg-[#f5a524]" : "bg-[#00c46a]"}`} style={{ width: `${used ? Math.max(3, pct) : 0}%` }} /></div>
      {note && <p className="mt-1 text-[11.5px] text-muted">{note}</p>}
    </div>
  );
}

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string; error?: string; cancelled?: string; trial?: string }> }) {
  const user = await requireUser();
  const lastPay = (await searchParams).paid ? await db.payment.findFirst({ where: { userId: user.id, paidAt: { gt: new Date(Date.now() - 864e5) } }, orderBy: { paidAt: "desc" }, select: { reference: true } }) : null;
  const sp = await searchParams;
  const acc = access(user);
  const seller = acc.state === "pro" || (acc.state === "grace" && acc.paid);
  const tier: Tier = isTier(user.tier) ? user.tier : "pro";
  const planName = seller ? tierName(tier) : "Pro";
  const [payments, quota, linkCount] = await Promise.all([
    db.payment.findMany({ where: { userId: user.id }, orderBy: { paidAt: "desc" }, take: 24 }),
    aiQuota(user),
    db.link.count({ where: { userId: user.id } }),
  ]);
  const lim = limitsFor(user);
  const intervalWord = user.planInterval === "annually" ? "year" : "month";
  const head = {
    pro: { name: planName, badge: "Active", tone: "bg-[#e3f9ee] text-[#05663a]" },
    trial: { name: "Free trial", badge: `${acc.daysLeft} day${acc.daysLeft === 1 ? "" : "s"} left`, tone: "bg-[#e3f9ee] text-[#05663a]" },
    grace: { name: planName, badge: "Ending", tone: "bg-[#fff4d6] text-[#8a5a00]" },
    expired: { name: "No active plan", badge: "Links paused", tone: "bg-[#fff1f0] text-[#b42318]" },
    new: { name: "No plan yet", badge: "", tone: "" },
    suspended: { name: "Suspended", badge: "", tone: "bg-[#fff1f0] text-[#b42318]" },
  }[acc.state];
  const sub = acc.state === "pro" && user.planExpiresAt
    ? `${price(tier, isInterval(user.planInterval) ? user.planInterval : "monthly").label} per ${intervalWord} · ${user.autoRenew ? `renews ${fmtDate(user.planExpiresAt)}` : `paid through ${fmtDate(user.planExpiresAt)}, no automatic charge`}`
    : acc.state === "trial" && acc.endsAt && user.autoRenew && user.cardLast4 ? `All Pro features until ${fmtDate(acc.endsAt)}. Then ${price(tier, isInterval(user.planInterval) ? user.planInterval : "monthly").label} for ${tierName(tier)} is charged to your card, unless you cancel before then.`
    : acc.state === "trial" && acc.endsAt ? `All Pro features until ${fmtDate(acc.endsAt)}. Pay any time; your paid time starts when the trial ends.`
    : acc.state === "grace" ? `Your plan ended. Links stay on for up to ${GRACE_DAYS} days. Renew so buyers never hit a paused link.`
    : acc.state === "expired" ? `Buyers can't reach you through your links right now. Your names, QR codes and data are kept for ${RESERVE_DAYS} days. Renew and everything comes back instantly.`
    : acc.state === "suspended" ? "This account is suspended. Reply to any of our emails to talk to us."
    : "Create your first link to start your 7-day free trial of Pro.";
  // How much of the current period is used (trial: 7 days; paid: the billing period).
  const total = acc.state === "trial" ? TRIAL_DAYS : DAYS[isInterval(user.planInterval) ? user.planInterval : "monthly"];
  const periodPct = (acc.state === "trial" || acc.state === "pro") && acc.endsAt ? Math.min(100, Math.max(4, Math.round(((total - acc.daysLeft) / total) * 100))) : null;
  const postersLive = await featureOn("posters");
  const plans = TIERS.map((t) => ({ tier: t, name: TIER_INFO[t].name, tagline: TIER_INFO[t].tagline, highlights: highlightsFor(t, postersLive), monthly: price(t, "monthly"), yearly: price(t, "annually") }));

  return (
    <div className="space-y-6">
      <div><p className="text-[13.5px] text-muted">Your plan and payments</p><h1 className="mt-1 text-ink">Plan & billing</h1></div>

      {user.giftEndsAt && user.giftEndsAt.getTime() > Date.now() && (
        <div className="rounded-[18px] bg-[#eef5ff] px-5 py-4 text-[14px] text-[#0a4fa8]">
          <b>You&apos;re trying {user.giftTier === "business" ? "Business" : "Pro"}, a gift from the Knotfy team,</b> until {user.giftEndsAt.toLocaleString("en-GB", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" })}. Afterwards your account goes back to how it was, with nothing to cancel. Like it? Choose a plan below to keep it.
        </div>
      )}
      {sp.paid && lastPay && <GoogleReviewOptIn orderId={lastPay.reference} email={user.email} country={(user.signupCountry ?? "NG").toUpperCase().slice(0, 2)} />}
      {sp.paid && <UrlSheet param="paid" state="success" title="Payment received" body={<>You&apos;re on <b className="font-semibold text-ink">{planName}</b>. Your links are live and everything is unlocked. A receipt is on its way to your email.</>} actions={[{ label: "Close" }, { label: "Go to dashboard", href: "/dashboard", primary: true }]} />}
      {sp.trial === "used" && <div role="alert" className="rounded-[18px] bg-[#fff8eb] px-5 py-4 text-[14px] text-[#7a4b00]"><b>That WhatsApp number already used its free trial.</b> Your link is saved. Choose a plan below to switch it on.</div>}
      {sp.cancelled && <div className="rounded-[18px] bg-white px-5 py-4 text-[14px] text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.07)]">{acc.state === "trial" ? <>Done. <b>You won&apos;t be charged.</b> Your free trial keeps running until {acc.endsAt && fmtDate(acc.endsAt)}, then your links pause until you choose a plan.</> : <>Auto-renew is off. You keep {planName} until {user.planExpiresAt && fmtDate(user.planExpiresAt)}. After that your links pause until you renew.</>}</div>}
      {sp.error && ERRORS[sp.error] && <div role="alert" className="rounded-[18px] bg-danger-soft px-5 py-4 text-[14px] text-danger">{ERRORS[sp.error]}</div>}
      {sp.error && ERRORS[sp.error] && <UrlSheet param="error" keepParam state="error" title="There is a problem" body={ERRORS[sp.error]} actions={[{ label: "Close" }, { label: "Try again", primary: true }]} />}
      {mockBilling() && <div className="rounded-[18px] border border-dashed border-warn/50 bg-warn-soft px-5 py-3 text-[13.5px] text-warn"><b>Test mode.</b> No Paystack keys are configured, so checkout uses a local test page and no money moves.</div>}

      {/* Current plan */}
      <section className="overflow-hidden rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)]">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="p-5 sm:p-6">
            <p className="text-[12.5px] font-medium text-muted">Current plan</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
              <p className="text-[28px] font-semibold leading-none tracking-[-0.03em] text-ink">{head.name}</p>
              {head.badge && <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${head.tone}`}>{head.badge}</span>}
            </div>
            <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-muted">{sub}</p>
            {user.cardLast4 && <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-black/[.04] px-2.5 py-1 text-[12px] text-ink-2"><span className="capitalize">{user.cardBrand ?? "Card"}</span> <span className="font-mono">•••• {user.cardLast4}</span></p>}
            {periodPct !== null && (
              <div className="mt-4 max-w-md">
                <div className="h-1.5 overflow-hidden rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-ink" style={{ width: `${periodPct}%` }} /></div>
                <p className="mt-1.5 text-[12px] text-muted">{acc.daysLeft} day{acc.daysLeft === 1 ? "" : "s"} {acc.state === "trial" ? "left in your trial" : user.autoRenew ? "until it renews" : "until it ends"}</p>
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <a href="#plans" className="flex h-9 items-center rounded-full bg-ink px-4 text-[13px] font-semibold text-white transition hover:bg-black">{seller ? "Change plan" : acc.state === "trial" ? "Choose a plan" : "See plans"}</a>
              {seller && (user.autoRenew || user.renewalFailedAt) && user.paystackSubCode && !mockBilling() && <form action={updateCard}><button className="flex h-9 items-center rounded-full bg-white px-4 text-[13px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.1)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.2)]">Update card</button></form>}
              {(seller || acc.state === "trial") && (user.autoRenew || user.renewalFailedAt) && <form action={cancelRenewal}><button className="flex h-9 items-center rounded-full px-3 text-[13px] text-muted transition hover:bg-black/[.04] hover:text-ink">Turn off auto-renew</button></form>}
            </div>
          </div>
          <div className="space-y-4 border-t border-black/[.06] bg-[#fafaf8] p-5 sm:p-6 lg:border-l lg:border-t-0">
            <p className="text-[12.5px] font-medium text-muted">Usage</p>
            <Meter label="AI actions this month" used={quota.used} limit={quota.limit} note={quota.on ? "Resets on the 1st. Basic tools keep working if you run out." : "AI is switched off on this server."} />
            <Meter label="Links" used={linkCount} limit={Math.max(lim.links, linkCount)} />
          </div>
        </div>
      </section>

      <PlanCards plans={plans} current={seller ? tier : null} trying={acc.state === "trial"} />

      <section className="rounded-[22px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:p-6">
        <p className="text-[13px] font-semibold text-ink">Every plan includes</p>
        <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {ALWAYS.map((f) => (
            <li key={f} className="flex items-start gap-2 text-[13px] text-ink-2"><svg className="mt-0.5 shrink-0 text-[#00a456]" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{f}</li>
          ))}
        </ul>
        <p className="mt-4 text-[12.5px] text-muted">Pay by card, bank transfer or USSD. Payments are processed securely by Paystack; Knotfy never sees your card number.</p>
      </section>

      <section className="overflow-hidden rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        <h2 className="px-5 pb-3 pt-5 text-[15.5px] font-semibold text-ink sm:px-6">Payment history</h2>
        {payments.length === 0 ? (
          <p className="border-t border-black/[.06] px-5 py-8 text-center text-[13.5px] text-muted sm:px-6">No payments yet. Your receipts will appear here.</p>
        ) : (
          <ul className="border-t border-black/[.06]">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 border-b border-black/[.05] px-5 py-3.5 last:border-0 sm:px-6">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-ink">{isTier(p.tier) ? TIER_INFO[p.tier].name : "Pro"} · {p.interval === "annually" ? "Yearly" : p.interval === "weekly" ? "Weekly" : "Monthly"}</p>
                  <p className="truncate text-[12px] text-muted">{fmtDate(p.paidAt)} · {p.recurring ? "Auto-renew" : "One-off"} · <span className="font-mono">{p.reference}</span></p>
                </div>
                <div className="text-right"><p className="text-[14.5px] font-semibold tabular text-ink">{fmtMoney(p.amount, p.currency)}</p><p className="text-[11.5px] text-[#05663a]">Paid</p></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
