"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import type { AuthState } from "@/app/(auth)/actions";
import { GoogleButton } from "./google-button";

/* Field with the label inside the box (Apple ID / Stripe style). */
function Field({ id, label, right, children }: { id: string; label: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="group relative block rounded-[16px] bg-white px-4 pb-2 pt-2.5 shadow-[0_0_0_1px_rgba(0,0,0,.09),0_1px_2px_rgba(0,0,0,.04)] transition focus-within:shadow-[0_0_0_2px_#00b25e,0_0_0_6px_rgba(0,196,106,.14)]">
      <span className="block text-[11.5px] font-medium text-muted transition group-focus-within:text-[#008f4b]">{label}</span>
      {children}
      {right && <span className="absolute right-2 top-1/2 -translate-y-1/2">{right}</span>}
    </label>
  );
}
const input = "block h-7 w-full bg-transparent text-[16px] text-ink outline-none placeholder:text-faint";

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

function Password({ id, name, autoComplete, minLength, label = "Password", meter = false }: { id: string; name: string; autoComplete: string; minLength?: number; label?: string; meter?: boolean }) {
  const [show, setShow] = useState(false);
  const [v, setV] = useState("");
  const s = strength(v);
  return (
    <div>
      <Field id={id} label={label} right={
        <button type="button" onClick={() => setShow((x) => !x)} aria-label={show ? "Hide password" : "Show password"} className="grid h-9 w-9 place-items-center rounded-full text-muted transition hover:bg-black/[.05] hover:text-ink">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {show ? <><path d="M3 3l18 18" /><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5.5 0 9 5.5 9.5 7a14 14 0 0 1-2.6 3.6M6.6 6.7C4.4 8.2 2.9 10.4 2.5 12c.5 1.5 4 7 9.5 7 1.7 0 3.2-.5 4.5-1.2" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>
              : <><path d="M2.5 12c.5-1.5 4-7 9.5-7s9 5.5 9.5 7c-.5 1.5-4 7-9.5 7s-9-5.5-9.5-7z" /><circle cx="12" cy="12" r="3" /></>}
          </svg>
        </button>
      }>
        <input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required minLength={minLength} value={v} onChange={(e) => setV(e.target.value)} className={`${input} pr-10`} />
      </Field>
      {meter && v && (
        <div className="mt-2 flex items-center gap-2 px-1">
          <div className="flex flex-1 gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < s ? (s <= 1 ? "bg-danger" : s === 2 ? "bg-warn" : "bg-[#00b25e]") : "bg-black/[.08]"}`} />)}</div>
          <span className="w-14 text-right text-[11.5px] text-muted">{["Too short", "Weak", "Okay", "Good", "Strong"][s]}</span>
        </div>
      )}
    </div>
  );
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={pending} className="relative flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#00c46a] text-[15.5px] font-semibold text-[#06140c] shadow-[0_1px_0_rgba(255,255,255,.4)_inset,0_10px_24px_-12px_rgba(0,160,85,.9)] transition hover:bg-[#00b862] active:scale-[.98] disabled:opacity-60">
      {pending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#06140c]/25 border-t-[#06140c]" />}
      {children}
    </button>
  );
}

const Alert = ({ tone, children }: { tone: "error" | "ok"; children: React.ReactNode }) => (
  <p role={tone === "error" ? "alert" : "status"} className={`rounded-[14px] px-4 py-3 text-[14px] leading-snug ${tone === "error" ? "bg-danger-soft text-danger" : "bg-[#e3f9ee] text-[#05663a]"}`}>{children}</p>
);

const Heading = ({ title, sub }: { title: string; sub: React.ReactNode }) => (
  <div className="mb-7 text-center">
    <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[32px]">{title}</h1>
    <p className="mt-2 text-[15px] text-muted">{sub}</p>
  </div>
);

export function AuthForm({ mode, action, claim, googleOn, notice, info }: { mode: "login" | "signup"; action: (s: AuthState, f: FormData) => Promise<AuthState>; claim?: string; googleOn: boolean; notice?: string; info?: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const signup = mode === "signup";
  return (
    <div>
      <Heading
        title={signup ? (claim ? `Claim /${claim}` : "Create your account") : "Log in to Knotfy"}
        sub={signup ? "Try every Pro feature free for 7 days." : "Welcome back. Your links missed you."}
      />
      <div className="space-y-5">
        {info && !state && <Alert tone="ok">{info}</Alert>}
        {googleOn && (
          <>
            <GoogleButton claim={claim} label="Continue with Google" className="!h-[52px] !text-[15.5px]" />
            <div className="flex items-center gap-3 text-[12.5px] text-faint"><span className="h-px flex-1 bg-black/[.08]" />or<span className="h-px flex-1 bg-black/[.08]" /></div>
          </>
        )}
        <form action={formAction} className="space-y-3">
          {claim && <input type="hidden" name="claim" value={claim} />}
          {signup && <Field id="name" label="Your name"><input id="name" name="name" autoComplete="name" defaultValue={state?.name} required placeholder="Amaka Okafor" className={input} /></Field>}
          <Field id="email" label="Email"><input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.email} required placeholder="you@business.com" className={input} /></Field>
          <Password id="password" name="password" autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 8 : undefined} label={signup ? "Create a password" : "Password"} meter={signup} />
          {!signup && <div className="flex justify-end px-1"><Link href="/forgot" className="text-[13px] font-medium text-[#008f4b] hover:underline">Forgot password?</Link></div>}
          {(state?.error || notice) && <Alert tone="error">{state?.error ?? notice}</Alert>}
          <div className="pt-1"><Submit pending={pending}>{pending ? "One moment…" : signup ? "Create account" : "Log in"}</Submit></div>
        </form>
        {signup && <p className="text-center text-[12px] leading-relaxed text-faint">By continuing you agree to our <Link href="/terms" className="underline hover:text-ink">Terms</Link> and <Link href="/privacy" className="underline hover:text-ink">Privacy Policy</Link>.</p>}
        <p className="text-center text-[14px] text-muted">
          {signup ? <>Already have an account? <Link className="font-semibold text-ink hover:underline" href="/login">Log in</Link></>
            : <>New to Knotfy? <Link className="font-semibold text-ink hover:underline" href="/signup">Create an account</Link></>}
        </p>
      </div>
    </div>
  );
}

export function ForgotForm({ action }: { action: (s: AuthState, f: FormData) => Promise<AuthState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <div>
      <Heading title={state?.ok ? "Check your inbox" : "Reset your password"} sub={state?.ok ? "The link works for one hour." : "We'll email you a link to choose a new one."} />
      {state?.ok ? (
        <div className="space-y-5">
          <Alert tone="ok">{state.ok}</Alert>
          <p className="text-center text-[14px] text-muted"><Link href="/login" className="font-semibold text-ink hover:underline">Back to log in</Link></p>
        </div>
      ) : (
        <form action={formAction} className="space-y-3">
          <Field id="email" label="Email"><input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.email} required placeholder="you@business.com" className={input} /></Field>
          {state?.error && <Alert tone="error">{state.error}</Alert>}
          <div className="pt-1"><Submit pending={pending}>{pending ? "Sending…" : "Send reset link"}</Submit></div>
          <p className="pt-3 text-center text-[14px] text-muted">Remembered it? <Link href="/login" className="font-semibold text-ink hover:underline">Log in</Link></p>
        </form>
      )}
    </div>
  );
}

export function ResetForm({ action, token }: { action: (s: AuthState, f: FormData) => Promise<AuthState>; token: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="t" value={token} />
      <Password id="password" name="password" autoComplete="new-password" minLength={8} label="New password" meter />
      {state?.error && <Alert tone="error">{state.error} {/expired|used/.test(state.error) && <Link href="/forgot" className="font-semibold underline">Get a new link</Link>}</Alert>}
      <div className="pt-1"><Submit pending={pending}>{pending ? "Saving…" : "Save new password"}</Submit></div>
    </form>
  );
}
