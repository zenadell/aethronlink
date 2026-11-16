import { AuthForm } from "@/components/auth-form";
import { googleEnabled } from "@/lib/google";
import { login } from "../actions";

export const metadata = { title: "Sign in · AethronLink" };

const ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled.",
  google_expired: "That took too long. Please try Google sign-in again.",
  google_state: "Something didn't match. Please try Google sign-in again.",
  google_failed: "Google sign-in didn't work this time. Please try again.",
  google_unverified: "Google hasn't verified that email, so we can't link it to your account. Sign in with your password.",
  google_off: "Google sign-in isn't available right now. Use your email and password.",
  suspended: "This account is suspended. Reply to any AethronLink email to talk to us.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; verified?: string }> }) {
  const { error, verified } = await searchParams;
  return (
    <>
      <h1 className="text-[36px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink sm:text-[40px]">Welcome back</h1>
      <p className="mb-8 mt-3 text-[16px] text-muted">See what your links earned since you last looked.</p>
      <AuthForm mode="login" action={login} googleOn={googleEnabled()} notice={error ? ERRORS[error] : undefined} info={verified ? "Email confirmed. Sign in to continue." : undefined} />
    </>
  );
}
