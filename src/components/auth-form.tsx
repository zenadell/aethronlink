"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import type { AuthState } from "@/app/(auth)/actions";
import { GoogleButton } from "./google-button";

const field =
  "peer h-[52px] w-full rounded-[14px] border-0 bg-[#f5f5f7] px-4 text-[15.5px] text-ink outline-none ring-1 ring-transparent transition placeholder:text-faint focus:bg-white focus:ring-[1.5px] focus:ring-brand focus:shadow-[0_0_0_5px_rgba(10,159,92,.12)]";
const label = "mb-1.5 block text-[13px] font-medium text-ink-2";

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

function Password({ id, name, autoComplete, minLength, showMeter = false }: { id: string; name: string; autoComplete: string; minLength?: number; showMeter?: boolean }) {
  const [show, setShow] = useState(false);
  const [v, setV] = useState("");
  const s = strength(v);
  return (
    <>
      <div className="relative">
        <input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required minLength={minLength} value={v} onChange={(e) => setV(e.target.value)} className={`${field} pr-12`} placeholder="••••••••" />
        <button type="button" onClick={() => setShow((x) => !x)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-black/[.05] hover:text-ink">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {show ? <><path d="M3 3l18 18" /><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5.5 0 9 5.5 9.5 7a14 14 0 0 1-2.6 3.6M6.6 6.7C4.4 8.2 2.9 10.4 2.5 12c.5 1.5 4 7 9.5 7 1.7 0 3.2-.5 4.5-1.2" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>
              : <><path d="M2.5 12c.5-1.5 4-7 9.5-7s9 5.5 9.5 7c-.5 1.5-4 7-9.5 7s-9-5.5-9.5-7z" /><circle cx="12" cy="12" r="3" /></>}
          </svg>
        </button>
      </div>
      {showMeter && v && (
        <div className="mt-2 flex items-center gap-2">
          <div className="flex flex-1 gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < s ? (s <= 1 ? "bg-danger" : s === 2 ? "bg-warn" : "bg-brand") : "bg-black/[.08]"}`} />)}</div>
          <span className="w-14 text-right text-[11.5px] text-muted">{["Too short", "Weak", "Okay", "Good", "Strong"][s]}</span>
        </div>
      )}
    </>
  );
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={pending} className="relative flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-ink text-[15.5px] font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,.2),0_10px_24px_-12px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.12)] transition hover:bg-black active:scale-[.98] disabled:opacity-60">
      {pending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
      {children}
    </button>
  );
}

const Alert = ({ tone, children }: { tone: "error" | "ok"; children: React.ReactNode }) => (
  <p role={tone === "error" ? "alert" : "status"} className={`rounded-[14px] px-4 py-3 text-[14px] leading-snug ${tone === "error" ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand-ink"}`}>{children}</p>
);

export function AuthForm({ mode, action, claim, googleOn, notice, info }: { mode: "login" | "signup"; action: (s: AuthState, f: FormData) => Promise<AuthState>; claim?: string; googleOn: boolean; notice?: string; info?: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const signup = mode === "signup";
  return (
    <div className="space-y-6">
      {info && !state && <Alert tone="ok">{info}</Alert>}
      {googleOn && (
        <>
          <GoogleButton claim={claim} label={signup ? "Sign up with Google" : "Continue with Google"} className="!h-[52px]" />
          <div className="flex items-center gap-3 text-[12.5px] text-faint"><span className="h-px flex-1 bg-black/[.08]" />or with email<span className="h-px flex-1 bg-black/[.08]" /></div>
        </>
      )}
      <form action={formAction} className="space-y-4">
        {claim && <input type="hidden" name="claim" value={claim} />}
        {signup && (
          <div><label htmlFor="name" className={label}>Your name</label><input id="name" name="name" autoComplete="name" defaultValue={state?.name} required placeholder="Amaka Okafor" className={field} /></div>
        )}
        <div><label htmlFor="email" className={label}>Email</label><input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.email} required placeholder="you@business.com" className={field} /></div>
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className={label}>Password</label>
            {!signup && <Link href="/forgot" className="text-[13px] font-medium text-brand hover:underline">Forgot password?</Link>}
          </div>
          <Password id="password" name="password" autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 8 : undefined} showMeter={signup} />
        </div>
        {(state?.error || notice) && <Alert tone="error">{state?.error ?? notice}</Alert>}
        <Submit pending={pending}>{pending ? "One moment…" : signup ? "Create account" : "Sign in"}</Submit>
      </form>
      {signup && <p className="text-center text-[12px] leading-relaxed text-faint">By creating an account you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>. We never sell your data.</p>}
      <p className="text-center text-[14px] text-muted">
        {signup ? <>Already have an account? <Link className="font-semibold text-ink hover:underline" href="/login">Sign in</Link></>
          : <>New to AethronLink? <Link className="font-semibold text-ink hover:underline" href="/signup">Create a free account</Link></>}
      </p>
    </div>
  );
}

export function ForgotForm({ action }: { action: (s: AuthState, f: FormData) => Promise<AuthState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  if (state?.ok) return (
    <div className="space-y-6">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16v12H4z" /><path d="M4 7l8 6 8-6" /></svg></div>
      <Alert tone="ok">{state.ok}</Alert>
      <p className="text-center text-[14px] text-muted"><Link href="/login" className="font-semibold text-ink hover:underline">Back to sign in</Link></p>
    </div>
  );
  return (
    <form action={formAction} className="space-y-4">
      <div><label htmlFor="email" className={label}>Email</label><input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.email} required placeholder="you@business.com" className={field} /></div>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Submit pending={pending}>{pending ? "Sending…" : "Send reset link"}</Submit>
      <p className="pt-2 text-center text-[14px] text-muted">Remembered it? <Link href="/login" className="font-semibold text-ink hover:underline">Sign in</Link></p>
    </form>
  );
}

export function ResetForm({ action, token }: { action: (s: AuthState, f: FormData) => Promise<AuthState>; token: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="t" value={token} />
      <div><label htmlFor="password" className={label}>New password</label><Password id="password" name="password" autoComplete="new-password" minLength={8} showMeter /></div>
      {state?.error && <Alert tone="error">{state.error} {/expired|used/.test(state.error) && <Link href="/forgot" className="font-semibold underline">Get a new link</Link>}</Alert>}
      <Submit pending={pending}>{pending ? "Saving…" : "Save new password"}</Submit>
    </form>
  );
}
