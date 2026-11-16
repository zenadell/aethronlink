import { AuthForm } from "@/components/auth-form";
import { login } from "../actions";

export const metadata = { title: "Sign in · AethronLink" };

export default function Page() {
  return (
    <>
      <h1 className="font-display text-[40px] font-semibold leading-none"><span className="text-gradient">Welcome </span><span className="font-serif-i text-money">back.</span></h1>
      <p className="mb-9 mt-4 text-ink-2">See what your links earned since you last looked.</p>
      <AuthForm mode="login" action={login} />
    </>
  );
}
