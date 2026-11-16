import Link from "next/link";
import { access, GRACE_DAYS } from "@/lib/plans";

type U = { plan: string; planExpiresAt: Date | null; trialEndsAt: Date | null; suspendedAt: Date | null; autoRenew: boolean; renewalFailedAt: Date | null };
const fmt = (d: Date) => d.toLocaleDateString("en", { weekday: "short", day: "numeric", month: "short" });

/** One banner at most, most urgent first. Server-rendered so dates match. */
export function BillingBanner({ user }: { user: U }) {
  const a = access(user);
  let tone: "danger" | "warn" | "neutral" | "brand", text: React.ReactNode, cta: string;
  if (a.state === "expired") {
    tone = "danger"; cta = "Renew Pro";
    text = <><b>Your links are paused.</b> Buyers who tap them see a paused page. Renew and they work again instantly, same names, same QR codes.</>;
  } else if (a.state === "grace") {
    tone = "warn"; cta = "Renew now";
    text = <><b>Your plan ended{a.endsAt ? ` on ${fmt(a.endsAt)}` : ""}.</b> Links stay on for up to {GRACE_DAYS} days, then pause.</>;
  } else if (a.state === "pro" && user.renewalFailedAt) {
    tone = "danger"; cta = "Update payment";
    text = <><b>Your renewal payment failed.</b> Update your card or pay by transfer to keep your links on.</>;
  } else if (a.state === "pro" && !user.autoRenew && a.daysLeft <= 3) {
    tone = "warn"; cta = "Renew";
    text = <><b>Pro ends {a.daysLeft <= 1 ? "tomorrow" : `in ${a.daysLeft} days`}</b>{a.endsAt ? ` (${fmt(a.endsAt)})` : ""}. No automatic charge is set up.</>;
  } else if (a.state === "trial") {
    tone = a.daysLeft <= 2 ? "warn" : "brand"; cta = "Choose a plan";
    text = <><b>Free trial: {a.daysLeft} day{a.daysLeft === 1 ? "" : "s"} left.</b> Everything is on. Pay any time; you won&apos;t lose your remaining trial days.</>;
  } else if (a.state === "new") {
    tone = "brand"; cta = "Create my link";
    text = <><b>Your 7-day free trial starts with your first link.</b> No card needed.</>;
    return <Bar tone={tone} text={text} cta={cta} href="/dashboard/links/new" />;
  } else return null;
  return <Bar tone={tone} text={text} cta={cta} href="/dashboard/billing" />;
}

function Bar({ tone, text, cta, href }: { tone: "danger" | "warn" | "neutral" | "brand"; text: React.ReactNode; cta: string; href: string }) {
  const cls = { danger: "border-danger/25 bg-danger-soft text-danger", warn: "border-warn/25 bg-warn-soft text-warn", neutral: "border-line bg-surface text-ink-2", brand: "border-brand/15 bg-brand-soft text-brand-ink" }[tone];
  return (
    <div className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${cls}`} role="status">
      <p>{text}</p>
      <Link href={href} className="shrink-0 font-semibold underline underline-offset-4">{cta} →</Link>
    </div>
  );
}
