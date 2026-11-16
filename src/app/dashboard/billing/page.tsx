import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { effectivePlan, LIMITS } from "@/lib/plans";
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

const FEATURES: [string, string, string][] = [
  ["AI actions a month (sale capture, posts, replies, win-backs)", String(AI_LIMITS.free), String(AI_LIMITS.seller)],
  ["Daily AI growth coach + customer book", "✓", "✓"],
  ["Links", "1", "Up to 25"],
  ["Channels per link", "2", "Unlimited"],
  ["Ref codes, app-opening redirect, QR codes", "✓", "✓"],
  ["Ban switch + backup number", "✓", "✓"],
  ["Trust page", "With AethronLink badge", "Your brand only"],
  ["Weekly report insights", "Top insight", "All insights"],
  ["Monday money report email", "—", "✓"],
  ["Sales export (CSV)", "—", "✓"],
];

const fmtDate = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string; error?: string; cancelled?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const plan = effectivePlan(user);
  const seller = plan === "seller";
  const [payments, quota] = await Promise.all([db.payment.findMany({ where: { userId: user.id }, orderBy: { paidAt: "desc" }, take: 24 }), aiQuota(user)]);
  const lapsed = user.plan === "seller" && !seller;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-gradient text-[32px] font-semibold leading-tight sm:text-[40px]">Plan & billing</h1>

      {sp.paid && <div className="rise rounded-2xl bg-brand-soft px-5 py-4 text-brand-ink"><b>Payment received. You&apos;re on Seller.</b> Everything is unlocked, including the Monday money report.</div>}
      {sp.cancelled && <div className="rounded-2xl border border-line bg-surface px-5 py-4 text-sm">Auto-renew is off. You keep Seller until {user.planExpiresAt && fmtDate(user.planExpiresAt)}, and your links keep working after that.</div>}
      {sp.error && ERRORS[sp.error] && <div role="alert" className="rounded-2xl bg-danger-soft px-5 py-4 text-sm text-danger">{ERRORS[sp.error]}</div>}
      {mockBilling() && <div className="rounded-2xl border border-dashed border-warn/50 bg-warn-soft px-5 py-3 text-sm text-warn"><b>Test mode.</b> No Paystack keys are configured, so checkout uses a local test page and no money moves.</div>}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[13px] text-muted">Current plan</p>
            <p className="font-display mt-1 flex items-center gap-2 text-2xl font-semibold">{seller ? "Seller" : "Free"} {seller && <Badge tone="brand">Active</Badge>}{lapsed && <Badge tone="warn">Expired</Badge>}</p>
            <p className="mt-1 text-sm text-muted">
              {seller && user.planExpiresAt
                ? user.autoRenew ? `Renews automatically on ${fmtDate(user.planExpiresAt)}.` : `Paid through ${fmtDate(user.planExpiresAt)}. No automatic charge.`
                : lapsed ? "Your Seller time ended. Your links still work; extra features are paused until you renew."
                : "Your link never expires on Free."}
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
              <p className="max-w-sm text-[13px] text-muted">{quota.on ? (seller ? "Resets on the 1st. Basic versions keep working if you run out." : "Seller gives you 600 a month: enough to read every sale and write every post.") : "AI isn't switched on for this server yet. Basic versions of each tool are working."}</p>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-gradient-to-r from-[#16c07a] via-[#7b61ff] to-[#0a84ff]" style={{ width: `${quota.used ? Math.max(2, pct) : 0}%` }} /></div>
          </Card>
        );
      })()}

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold">{seller ? "Add more time" : "Upgrade to Seller"}</h2>
          <p className="mb-5 mt-1 text-sm text-muted">{seller ? "Paying ahead? Time is added to the end of your current period." : "One extra sale a month covers it."}</p>
          <PlanPicker isSeller={seller} />
        </Card>

        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left"><th className="p-4 font-medium text-muted">What you get</th><th className="p-4 text-center font-medium text-muted">Free</th><th className="bg-brand/[.12] p-4 text-center font-semibold text-brand">Seller</th></tr></thead>
            <tbody className="divide-y divide-line">
              {FEATURES.map(([f, a, b]) => (
                <tr key={f}><td className="p-3.5 pl-4">{f}</td><td className="p-3.5 text-center text-muted">{a}</td><td className="bg-brand/[.05] p-3.5 text-center font-medium text-ink">{b}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line p-4 text-xs text-muted">Team plan (round-robin across sales reps, revenue per rep) is coming soon.</p>
        </Card>
      </div>

      {payments.length > 0 && (
        <Card className="overflow-hidden">
          <h2 className="font-display p-5 pb-3 text-lg font-semibold">Payment history</h2>
          <ul className="divide-y divide-line border-t border-line">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                <div><p className="font-medium capitalize">Seller · {p.interval === "annually" ? "yearly" : p.interval}</p><p className="text-xs text-muted">{fmtDate(p.paidAt)} · {p.recurring ? "auto-renew" : "one-off"} · <span className="font-mono">{p.reference}</span></p></div>
                <p className="font-semibold tabular">{fmtMoney(p.amount, p.currency)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="text-xs text-muted">Limits: Free {LIMITS.free.links} link / {LIMITS.free.channels} channels · Seller {LIMITS.seller.links} links. Downgrading never deletes data or breaks links you&apos;ve shared.</p>
    </div>
  );
}
