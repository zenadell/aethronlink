import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { access, GRACE_DAYS, LIMITS, RESERVE_DAYS } from "@/lib/plans";
import { fmtMoney } from "@/lib/money";
import { mockBilling } from "@/lib/paystack";
import { Badge, Card, btn } from "@/components/ui";
import { PlanPicker } from "@/components/plan-picker";
import { cancelRenewal, updateCard } from "./actions";
import { AI_LIMITS, aiQuota } from "@/lib/ai";

export const metadata = { title: "Plan & billing · AethronLink" };

const ERRORS: Record<string, string> = {
  config: "Payments aren't set up on this server yet. Add the Paystack keys (see README).",
  paystack: "Paystack didn't respond. Nothing was charged. Please try again.",
  verify: "We couldn't confirm that payment. If you were charged, it'll be applied automatically within a few minutes.",
  unpaid: "That payment didn't go through. Nothing was charged.",
  plan: "Choose a plan to continue.",
};

const FEATURES: string[] = [
  `Up to ${LIMITS.seller.links} links, unlimited channels`,
  "Ref codes, app-opening redirect, QR codes, ban switch",
  "Picture previews on WhatsApp and Instagram",
  `${AI_LIMITS.seller} AI actions a month (screenshot sales, posts, replies, win-backs)`,
  "Customer book, growth coach, Monday money report",
  "Listed in AethronLink Explore + Google-friendly page",
  "Boost campaigns (paid separately, from ₦5,000)",
  "Trust page with your brand only, CSV export",
];

const fmtDate = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string; error?: string; cancelled?: string; trial?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const acc = access(user);
  const seller = acc.state === "pro" || (acc.state === "grace" && acc.paid);
  const [payments, quota] = await Promise.all([db.payment.findMany({ where: { userId: user.id }, orderBy: { paidAt: "desc" }, take: 24 }), aiQuota(user)]);
  const status = {
    pro: ["Pro", "brand", "Active"], trial: ["Free trial", "brand", `${acc.daysLeft} day${acc.daysLeft === 1 ? "" : "s"} left`],
    grace: ["Pro", "warn", "Ending"], expired: ["Paused", "warn", "Links paused"], new: ["Not started", "neutral", ""], suspended: ["Suspended", "danger", ""],
  }[acc.state] as [string, "brand" | "warn" | "neutral" | "danger", string];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-gradient text-[32px] font-semibold leading-tight sm:text-[40px]">Plan & billing</h1>

      {sp.paid && <div className="rise rounded-2xl bg-brand-soft px-5 py-4 text-brand-ink"><b>Payment received. You&apos;re on Pro.</b> Your links are live and everything is unlocked.</div>}
      {sp.trial === "used" && <div role="alert" className="rounded-2xl bg-warn-soft px-5 py-4 text-sm text-warn"><b>That WhatsApp number already used its free trial.</b> Your link is saved. Choose a plan below to switch it on.</div>}
      {sp.cancelled && <div className="rounded-2xl border border-line bg-surface px-5 py-4 text-sm">Auto-renew is off. You keep Pro until {user.planExpiresAt && fmtDate(user.planExpiresAt)}. After that your links pause until you renew.</div>}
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
              <p className="max-w-sm text-[13px] text-muted">{quota.on ? (seller ? "Resets on the 1st. Basic versions keep working if you run out." : "Pro gives you 600 a month: enough to read every sale and write every post.") : "AI isn't switched on for this server yet. Basic versions of each tool are working."}</p>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-gradient-to-r from-[#16c07a] via-[#7b61ff] to-[#0a84ff]" style={{ width: `${quota.used ? Math.max(2, pct) : 0}%` }} /></div>
          </Card>
        );
      })()}

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold">{seller ? "Add more time" : "Upgrade to Pro"}</h2>
          <p className="mb-5 mt-1 text-sm text-muted">{seller ? "Paying ahead? Time is added to the end of your current period." : "One extra sale a month covers it."}</p>
          <PlanPicker isSeller={seller} />
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold">Everything in Pro</h2>
          <ul className="mt-4 space-y-3">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-3 text-[14px] text-ink-2"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-[11px] text-white">✓</span>{f}</li>
            ))}
          </ul>
        </Card>
      </div>

      {payments.length > 0 && (
        <Card className="overflow-hidden">
          <h2 className="font-display p-5 pb-3 text-lg font-semibold">Payment history</h2>
          <ul className="divide-y divide-line border-t border-line">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                <div><p className="font-medium capitalize">Pro · {p.interval === "annually" ? "yearly" : p.interval}</p><p className="text-xs text-muted">{fmtDate(p.paidAt)} · {p.recurring ? "auto-renew" : "one-off"} · <span className="font-mono">{p.reference}</span></p></div>
                <p className="font-semibold tabular">{fmtMoney(p.amount, p.currency)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
