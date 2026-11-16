import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { limitsFor } from "@/lib/plans";
import { googleEnabled } from "@/lib/google";
import { Card } from "@/components/ui";
import { setEmailPref } from "../actions";
import { ProfileForm, ResendVerify } from "@/components/settings-forms";
import { GoogleButton } from "@/components/google-button";

export const metadata = { title: "Settings · AethronLink" };

function Toggle({ what, on, title, body, locked }: { what: string; on: boolean; title: string; body: string; locked?: string }) {
  return (
    <form action={setEmailPref} className="flex items-center justify-between gap-4 py-4">
      <input type="hidden" name="what" value={what} /><input type="hidden" name="on" value={on ? "0" : "1"} />
      <div><p className="text-[14.5px] font-medium text-ink">{title}</p><p className="mt-0.5 text-[13px] text-muted">{locked ?? body}</p></div>
      <button aria-label={`${on ? "Turn off" : "Turn on"} ${title}`} className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-black/15"}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </form>
  );
}

export default async function SettingsPage() {
  const user = await requireUser();
  const canReport = limitsFor(user).weeklyEmail;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="font-display text-[34px] font-semibold leading-none sm:text-[40px]">Settings</h1>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Profile</h2>
        <ProfileForm name={user.name} businessName={user.businessName ?? ""} />
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Sign-in</h2>
        <div className="mt-3 divide-y divide-line">
          <div className="flex items-center justify-between gap-4 py-3.5">
            <div><p className="text-[14.5px] font-medium">Email</p><p className="text-[13px] text-muted">{user.email}</p></div>
            {user.emailVerifiedAt ? <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-medium text-brand-ink">Confirmed</span> : <ResendVerify />}
          </div>
          <div className="flex items-center justify-between gap-4 py-3.5">
            <div><p className="text-[14.5px] font-medium">Google</p><p className="text-[13px] text-muted">{user.googleId ? "Connected. You can sign in with Google." : "Sign in with Google using this same email to connect it."}</p></div>
            {user.googleId ? <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-medium text-brand-ink">Connected</span> : googleEnabled() ? <div className="w-44"><GoogleButton label="Connect" className="!h-9 !text-[13px]" /></div> : null}
          </div>
          <div className="flex items-center justify-between gap-4 py-3.5">
            <div><p className="text-[14.5px] font-medium">Password</p><p className="text-[13px] text-muted">{user.passwordHash ? "Set. Change it with a reset link sent to your email." : "Not set. You sign in with Google."}</p></div>
            <Link href="/forgot" className="rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.1)]">{user.passwordHash ? "Change" : "Add a password"}</Link>
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Emails</h2>
        <p className="mt-1 text-[13px] text-muted">Receipts, security alerts and password emails always arrive.</p>
        <div className="mt-2 divide-y divide-line">
          <Toggle what="report" on={user.weeklyReport && canReport} title="Monday money report" body="What sold last week, by channel, and what to post more of." locked={canReport ? undefined : "Included with Seller. Turning it on takes you to upgrade."} />
          <Toggle what="tips" on={user.emailTips} title="Tips and reminders" body="Helpful nudges, like when your link hasn't had chats yet. A few a month at most." />
        </div>
      </Card>
    </div>
  );
}
