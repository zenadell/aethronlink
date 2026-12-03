import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { limitsFor } from "@/lib/plans";
import { googleEnabled } from "@/lib/google";
import { Card } from "@/components/ui";
import { setEmailPref } from "../actions";
import { logout } from "@/app/(auth)/actions";
import { ReviewPrompt } from "@/components/review-prompt";
import { db } from "@/lib/db";
import { featureOn } from "@/lib/features";
import { ProfileForm, ResendVerify } from "@/components/settings-forms";
import { GoogleButton } from "@/components/google-button";

export const metadata = { title: "Settings · Knotfy" };

function Toggle({ what, on, title, body, locked }: { what: string; on: boolean; title: string; body: string; locked?: string }) {
  return (
    <form action={setEmailPref} className="flex items-center justify-between gap-4 py-4">
      <input type="hidden" name="what" value={what} /><input type="hidden" name="on" value={on ? "0" : "1"} />
      <div className="min-w-0"><p className="text-[14.5px] font-medium text-ink">{title}</p><p className="mt-0.5 text-[13px] leading-snug text-muted">{locked ?? body}</p></div>
      <button aria-label={`${on ? "Turn off" : "Turn on"} ${title}`} className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-black/15"}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </form>
  );
}

export default async function SettingsPage() {
  const user = await requireUser();
  const canReport = limitsFor(user).weeklyEmail;
  const refOn = user.role === "admin" || (await featureOn("referrals"));
  const appOn = user.role === "admin" || (await featureOn("homeApp"));
  const review = await db.review.findUnique({ where: { userId: user.id }, select: { rating: true, quote: true, status: true } });
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="font-display text-[34px] font-semibold leading-none sm:text-[40px]">Settings</h1>

      <nav aria-label="More" className="overflow-hidden rounded-[20px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07)] lg:hidden">
        {[
          ["/dashboard/promote", "Promote", "Get listed on Explore and run Boost ads"],
          ["/dashboard/customers", "Customers", "Everyone who has bought from you"],
          ["/dashboard/report", "Weekly report", "What sold, and where it came from"],
          ["/dashboard/billing", "Plan & billing", "Your plan, renewals and receipts"],
          ...(refOn ? [["/dashboard/referrals", "Refer & earn", "Invite sellers, earn when they subscribe"]] : []),
          ...(appOn ? [["/dashboard/app", "Get the Knotfy app", "Put Knotfy on your home screen: one tap to your dashboard"]] : []),
          ["/dashboard/community", "Knotfy community", "Our WhatsApp channel and socials: updates and tips"],
        ].map(([href, t, d]) => (
          <Link key={href} href={href} className="flex items-center gap-3 border-b border-black/[.05] px-4 py-3.5 last:border-0 active:bg-black/[.03]">
            <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-medium text-ink">{t}</span><span className="block truncate text-[12.5px] text-muted">{d}</span></span>
            <span className="text-muted">›</span>
          </Link>
        ))}
      </nav>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Profile</h2>
        <ProfileForm name={user.name} businessName={user.businessName ?? ""} />
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Sign-in</h2>
        <div className="mt-3 divide-y divide-line">
          <div className="flex flex-col items-start gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div><p className="text-[14.5px] font-medium">Email</p><p className="text-[13px] text-muted">{user.email}</p></div>
            {user.emailVerifiedAt ? <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-medium text-brand-ink">✓ Confirmed</span> : <ResendVerify />}
          </div>
          <div className="flex flex-col items-start gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div><p className="text-[14.5px] font-medium">Google</p><p className="text-[13px] text-muted">{user.googleId ? "Connected. You can sign in with Google." : "Sign in with Google using this same email to connect it."}</p></div>
            {user.googleId ? <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-medium text-brand-ink">Connected</span> : googleEnabled() ? <div className="w-full sm:w-44"><GoogleButton label="Connect Google" className="!h-10 !text-[13.5px]" /></div> : null}
          </div>
          <div className="flex flex-col items-start gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div><p className="text-[14.5px] font-medium">Password</p><p className="text-[13px] text-muted">{user.passwordHash ? "Set. Change it with a reset link sent to your email." : "Not set. You sign in with Google."}</p></div>
            <Link href="/forgot" className="shrink-0 whitespace-nowrap rounded-full bg-white px-4 py-2 text-[13px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.1)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.2)]">{user.passwordHash ? "Change" : "Add a password"}</Link>
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Emails</h2>
        <p className="mt-1 text-[13px] text-muted">Receipts, security alerts and password emails always arrive.</p>
        <div className="mt-2 divide-y divide-line">
          <Toggle what="report" on={user.weeklyReport && canReport} title="Monday money report" body="What sold last week, by channel, and what to post more of." locked={canReport ? undefined : "Included with Pro. Turning it on takes you to upgrade."} />
          <Toggle what="tips" on={user.emailTips} title="Tips and reminders" body="Helpful nudges, like when your link hasn't had chats yet. A few a month at most." />
        </div>
      </Card>

      <Card id="review" className="scroll-mt-24 p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Review Knotfy</h2>
        <p className="mt-1 text-[13px] text-muted">{review ? `Thanks for your review${review.status === "approved" ? ". It's on our website." : ". We'll read it soon."} You can update it any time.` : "Tell other sellers how Knotfy is working for you."}</p>
        <div className="mt-3"><ReviewPrompt compact name={user.name} business={user.businessName ?? ""} existing={review ? { rating: review.rating, quote: review.quote } : null} /></div>
      </Card>

      <Card className="flex items-center justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0"><p className="text-[14.5px] font-medium text-ink">Plan & billing</p><p className="text-[13px] text-muted">Change plan, renewals and receipts.</p></div>
        <Link href="/dashboard/billing" className="shrink-0 whitespace-nowrap rounded-full bg-white px-4 py-2 text-[13px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.1)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.2)]">Open</Link>
      </Card>

      <form action={logout} className="pt-1">
        <button className="h-12 w-full rounded-[16px] bg-white text-[14.5px] font-medium text-[#c4320a] shadow-[0_0_0_1px_rgba(17,24,20,.07)] transition hover:bg-[#fff6f4]">Sign out</button>
      </form>
    </div>
  );
}
