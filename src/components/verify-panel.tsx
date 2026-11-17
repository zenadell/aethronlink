"use client";
import { useActionState } from "react";
import { continueAfterVerify, resendVerification, restartSignup, type AuthState } from "@/app/(auth)/actions";

/** "Check your email" — the only screen an unconfirmed account can see. */
export function VerifyPanel({ email, name, inbox, expired }: { email: string; name: string; inbox: { label: string; url: string } | null; expired: boolean }) {
  const [sent, resend, sending] = useActionState<AuthState, FormData>(resendVerification, undefined);
  const [cont, check, checking] = useActionState<AuthState, FormData>(continueAfterVerify, undefined);
  return (
    <div className="text-center">
      <div className="relative mx-auto mb-6 grid h-[72px] w-[72px] place-items-center rounded-[22px] bg-[#e7f8ef] text-[#00a456]">
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></svg>
        <span className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-[#00c46a] text-[12px] font-bold text-[#06140c] ring-4 ring-white">1</span>
      </div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] text-ink">{expired ? "That link expired" : "Check your email"}</h1>
      <p className="mx-auto mt-2 max-w-[340px] text-[15px] leading-relaxed text-muted">
        {expired ? "No problem. Send a fresh link below." : <>{name ? `${name}, we` : "We"} sent a link to <b className="font-semibold text-ink">{email}</b>. Tap it to open your account.</>}
      </p>

      <div className="mt-7 space-y-2.5">
        {inbox && (
          <a href={inbox.url} target="_blank" rel="noreferrer" className="flex h-[52px] w-full items-center justify-center rounded-full bg-[#00c46a] text-[15.5px] font-semibold text-[#06140c] shadow-[0_10px_24px_-12px_rgba(0,160,85,.9)] transition hover:bg-[#00b862]">{inbox.label}</a>
        )}
        <form action={check}>
          <button disabled={checking} className={`flex h-[52px] w-full items-center justify-center rounded-full text-[15px] font-semibold transition disabled:opacity-60 ${inbox ? "bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.1)] hover:shadow-[0_0_0_1px_rgba(0,0,0,.2)]" : "bg-[#00c46a] text-[#06140c] hover:bg-[#00b862]"}`}>
            {checking ? "Checking…" : "I've confirmed it, continue"}
          </button>
        </form>
      </div>
      {cont?.error && <p role="alert" className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-[13.5px] text-warn">{cont.error}</p>}

      <div className="mt-6 rounded-2xl bg-black/[.035] px-4 py-3.5 text-left text-[13.5px] leading-relaxed text-ink-2">
        <p className="font-medium text-ink">Can&apos;t find it?</p>
        <p className="mt-0.5 text-muted">It comes from <b className="font-medium text-ink-2">Knotfy</b> and can take a minute. Check Spam and the Promotions tab, then resend.</p>
        <form action={resend} className="mt-2.5">
          <button disabled={sending} className="font-semibold text-[#008f4b] underline-offset-4 hover:underline disabled:opacity-60">{sending ? "Sending…" : "Resend the link"}</button>
        </form>
        {sent?.ok && <p className="mt-1.5 text-[13px] text-[#05663a]">{sent.ok}</p>}
        {sent?.error && <p className="mt-1.5 text-[13px] text-warn">{sent.error}</p>}
      </div>

      <form action={restartSignup} className="mt-5">
        <button className="text-[13.5px] text-muted underline-offset-4 hover:text-ink hover:underline">Wrong email? Start again</button>
      </form>
    </div>
  );
}
