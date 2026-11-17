import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { access, GRACE_DAYS, isTier, RESERVE_DAYS, TIER_INFO, tierName, type Tier } from "@/lib/plans";
import { fmtMoney } from "@/lib/money";
import { mockBilling } from "@/lib/paystack";
import { Badge, Card, btn } from "@/components/ui";
import { PlanPicker } from "@/components/plan-picker";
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

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string; error?: string; cancelled?: string; trial?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const acc = access(user);
  const seller = acc.state === "pro" || (acc.state === "grace" && acc.paid);
  const tier: Tier = isTier(user.tier) ? user.tier : "pro";
  const planName = seller ? tierName(tier) : "Pro";
  const [payments, quota] = await Promise.all([db.payment.findMany({ where: { userId: user.id }, orderBy: { paidAt: "desc" }, take: 24 }), aiQuota(user)]);
  const status = {
    pro: [planName, "brand", "Active"], trial: ["Free trial", "brand", `${acc.daysLeft} day${acc.daysLeft === 1 ? "" : "s"} left`],
    grace: [planName, "warn", "Ending"], expired: ["Paused", "warn", "Links paused"], new: ["Not started", "neutral", ""], suspended: ["Suspended", "danger", ""],
  }[acc.state] as [string, "brand" | "warn" | "neutral" | "danger", string];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-gradient text-[32px] font-semibold leading-tight sm:text-[40px]">Plan & billing</h1>

      {sp.paid && <div className="rise rounded-2xl bg-brand-soft px-5 py-4 text-brand-ink"><b>Payment received. You&apos;re on {planName}.</b> Your links are live and everything is unlocked.</div>}
      {sp.trial === "used" && <div role="alert" className="rounded-2xl bg-warn-soft px-5 py-4 text-sm text-warn"><b>That WhatsApp number already used its free trial.</b> Your link is saved. Choose a plan below to switch it on.</div>}
      {sp.cancelled && <div className="rounded-2xl border border-line bg-surface px-5 py-4 text-sm">Auto-renew is off. You keep {planName} until {user.planExpiresAt && fmtDate(user.planExpiresAt)}. After that your links pause until you renew.</div>}
      {sp.error && ERRORS[sp.error] && <div role="alert" className="rounded-2xl bg-danger-soft px-5 py-4 text-sm text-danger">{ERRORS[sp.error]}</div>}
      {mockBilling() && <div className="rounded-2xl border border-dashed border-warn/50 bg-warn-soft px-5 py-3 text-sm text-warn"><b>Test mode.</b> No Paystack keys are configured, so checkout uses a local test page and no money moves.</div>}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[13px] text-muted">Current plan</p>
            <p className="font-display mt-1 flex items-center gap-2 text-2xl font-semibold">{status[0]} {status[2] && <Badge tone={status[1]}>{status[2]}</Badge>}</p>
            <p className="mt-1 max-w-xl text-sm text-muted">
              {acc.state === "pro" && user.planExpiresAt ? (user.autoRenew ? `Renews automatically on ${fmtDate(user.planExpiresAt)}.` : `Paid through ${fmtDate(user.planExpiresAt)}. No automatic charge.`)
                : acc.state === "trial" && acc.endsAt ? `Everything in Pro is on until ${fmtDate(acc.endsAt)}. Pay any time; your paid time starts when the trial ends.`
                : acc.state === "grace" ? `Your plan ended. Links stay on for up to ${GRACE_DAYS} days. Renew now so buyers never hit a paused link.`
                : acc.state === "expired" ? `Your links are paused, so buyers can't reach you through them. Your names, QR codes and data are kept for ${RESERVE_DAYS} days. Renew and everything comes back instantly.`
                : acc.state === "suspended" ? "This account is suspended. Reply to any of our emails to talk to us."
                : "Create your first link to start your 7-day free trial."}
            </p>
          </div>
          {seller && (user.autoRenew || user.renewalFailedAt) && (
            <div className="flex flex-wrap gap-2">
              {user.paystackSubCode && !mockBilling() && <form action={updateCard}><button className={btn("secondary")}>Update card</button></form>}
              <form action={cancelRenewal}><button className={btn("ghost")}>Turn off auto-renew</button></form>
            </div>
          )}
        </div>
      </Card>

      {(() => {
        const pct = Math.min(100, Math.round((quota.used / quota.limit) * 100));
        return (
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[14px] font-semibold text-[#5a3fe0]">AI actions this month</p>
                <p className="font-display mt-1 text-[26px] font-semibold tabular">{quota.used} <span className="text-[16px] font-normal text-muted">of {quota.limit}</span></p>
              </div>
              <p className="max-w-sm text-[13px] text-muted">{quota.on ? (seller ? "Resets on the 1st. Basic versions keep working if you run out." : "Starter gives you 30 a month, Pro 600, Business 1,500.") : "AI isn't switched on for this server yet. Basic versions of each tool are working."}</p>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-gradient-to-r from-[#16c07a] via-[#7b61ff] to-[#0a84ff]" style={{ width: `${quota.used ? Math.max(2, pct) : 0}%` }} /></div>
          </Card>
        );
      })()}

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold">{seller ? "Change plan or add time" : "Choose your plan"}</h2>
        <p className="mb-5 mt-1 text-sm text-muted">{seller ? "Paying ahead? Time is added to the end of your current period." : "One extra sale a month covers it."}</p>
        <PlanPicker current={seller ? tier : null} paid={seller} />
        <div className="mt-6 border-t border-line pt-5">
          <p className="text-[13px] font-semibold text-ink">Every plan includes</p>
          <ul className="grid-cols-1 mt-3 grid gap-2 sm:grid-cols-3">
            {ALWAYS.map((f) => (
              <li key={f} className="flex items-start gap-2 text-[13px] text-ink-2"><span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand text-[10px] text-white">✓</span>{f}</li>
            ))}
          </ul>
        </div>
      </Card>

      {payments.length > 0 && (
        <Card className="overflow-hidden">
          <h2 className="font-display p-5 pb-3 text-lg font-semibold">Payment history</h2>
          <ul className="divide-y divide-line border-t border-line">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                <div><p className="font-medium">{isTier(p.tier) ? TIER_INFO[p.tier].name : "Pro"} · {p.interval === "annually" ? "yearly" : p.interval}</p><p className="text-xs text-muted">{fmtDate(p.paidAt)} · {p.recurring ? "auto-renew" : "one-off"} · <span className="font-mono">{p.reference}</span></p></div>
                <p className="font-semibold tabular">{fmtMoney(p.amount, p.currency)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
