import { AuthForm } from "@/components/auth-form";
import { login } from "../actions";

export const metadata = { title: "Sign in · AethronLink" };

export default function Page() {
  return (
    <>
      <h1 className="font-display text-3xl font-semibold">Welcome back</h1>
      <p className="mb-8 mt-2 text-muted">See what your links earned since you last looked.</p>
      <AuthForm mode="login" action={login} />
    </>
  );
}
