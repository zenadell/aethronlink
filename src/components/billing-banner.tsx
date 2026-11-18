import Link from "next/link";
import { access, GRACE_DAYS } from "@/lib/plans";

type U = { plan: string; planExpiresAt: Date | null; trialEndsAt: Date | null; suspendedAt: Date | null; autoRenew: boolean; renewalFailedAt: Date | null; trialCardRef?: string | null };
const fmt = (d: Date) => d.toLocaleDateString("en", { weekday: "short", day: "numeric", month: "short" });

/** One banner at most, most urgent first. Server-rendered so dates match. */
export function BillingBanner({ user, hasLink = false }: { user: U; hasLink?: boolean }) {
  const a = access(user);
  if (a.state === "new" && hasLink) return <Bar tone="brand" text={<><b>Your link is off until you start your free trial.</b> It takes a minute, and you pay nothing today.</>} cta="Start free trial" href="/dashboard/start-trial" />;
  if (a.state === "trial" && !user.trialCardRef && a.daysLeft > 0) return <Bar tone="brand" text={<><b>{a.daysLeft} day{a.daysLeft === 1 ? "" : "s"} left in your short trial.</b> Add a card to get the full 7 days and keep your links on without a break.</>} cta="Add a card" href="/dashboard/start-trial" />;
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
  } else if (a.state === "trial" && a.daysLeft <= 2) {
    // Calm trial days are shown on the overview; the banner only appears when it's ending.
    tone = "warn"; cta = "Choose a plan";
    text = <><b>Your free trial ends {a.daysLeft <= 1 ? "tomorrow" : `in ${a.daysLeft} days`}.</b> Pick a plan to keep your links on. Your remaining days aren&apos;t lost.</>;
  } else return null;
  return <Bar tone={tone} text={text} cta={cta} href="/dashboard/billing" />;
}

function Bar({ tone, text, cta, href }: { tone: "danger" | "warn" | "neutral" | "brand"; text: React.ReactNode; cta: string; href: string }) {
  const t = {
    danger: { box: "bg-[#fff1f0] text-[#9f1d14] shadow-[inset_0_0_0_1px_rgba(217,45,32,.18)]", dot: "bg-[#e5484d]", btn: "bg-[#d92d20] text-white hover:bg-[#b42318]" },
    warn: { box: "bg-[#fff8eb] text-[#7a4b00] shadow-[inset_0_0_0_1px_rgba(214,140,0,.22)]", dot: "bg-[#f5a524]", btn: "bg-ink text-white hover:bg-black" },
    neutral: { box: "bg-white text-ink-2 shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]", dot: "bg-muted", btn: "bg-ink text-white hover:bg-black" },
    brand: { box: "bg-[#effaf4] text-[#05663a] shadow-[inset_0_0_0_1px_rgba(0,178,94,.2)]", dot: "bg-[#00c46a]", btn: "bg-[#00c46a] text-[#06140c] hover:bg-[#00b862]" },
  }[tone];
  return (
    <div className={`mb-6 flex flex-col gap-3 rounded-[20px] px-4 py-3.5 text-[14px] leading-snug sm:flex-row sm:items-center sm:justify-between ${t.box}`} role="status">
      <p className="flex items-start gap-2.5"><span className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${t.dot}`} /><span>{text}</span></p>
      <Link href={href} className={`inline-flex h-9 shrink-0 items-center justify-center self-start whitespace-nowrap rounded-full px-4 text-[13.5px] font-semibold transition sm:self-auto ${t.btn}`}>{cta}</Link>
    </div>
  );
}
