import Link from "next/link";
import { effectivePlan } from "@/lib/plans";

type U = { plan: string; planExpiresAt: Date | null; autoRenew: boolean; renewalFailedAt: Date | null };
const DAY = 864e5;
const fmt = (d: Date) => d.toLocaleDateString("en", { weekday: "short", day: "numeric", month: "short" });

/** One banner at most, most urgent first. Server-rendered so dates match. */
export function BillingBanner({ user }: { user: U }) {
  if (user.plan !== "seller" || !user.planExpiresAt) return null;
  const end = user.planExpiresAt, left = end.getTime() - Date.now();
  const active = effectivePlan(user) === "seller";
  const days = Math.ceil(left / DAY);

  let tone: "danger" | "warn" | "neutral", text: React.ReactNode, cta: string;
  if (user.renewalFailedAt && active) {
    tone = "danger"; cta = "Update payment";
    text = <><b>Your renewal payment failed.</b> Seller stays on for a short grace period. Update your card or pay by transfer to keep it.</>;
  } else if (active && left <= 0) {
    tone = "warn"; cta = "Renew now";
    text = <><b>Seller ended on {fmt(end)}.</b> We&apos;ve kept your features on for a few extra days.</>;
  } else if (active && !user.autoRenew && days <= 3) {
    tone = "warn"; cta = "Renew";
    text = <><b>Seller ends {days <= 1 ? "tomorrow" : `in ${days} days`}</b> ({fmt(end)}). No automatic charge is set up.</>;
  } else if (!active && left > -14 * DAY) {
    tone = "neutral"; cta = "Renew Seller";
    text = <><b>Seller has ended.</b> Your links and data are safe; insights and the Monday report are paused.</>;
  } else return null;

  const cls = { danger: "border-danger/25 bg-danger-soft text-danger", warn: "border-warn/25 bg-warn-soft text-warn", neutral: "border-line bg-surface text-ink-2" }[tone];
  return (
    <div className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${cls}`} role="status">
      <p>{text}</p>
      <Link href="/dashboard/billing" className="shrink-0 font-semibold underline underline-offset-4">{cta} →</Link>
    </div>
  );
}
