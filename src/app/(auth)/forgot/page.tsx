import { ForgotForm } from "@/components/auth-form";
import { forgotPassword } from "../actions";

export const metadata = { title: "Reset your password · AethronLink" };

export default function Page() {
  return (
    <>
      <h1 className="text-[36px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink sm:text-[40px]">Forgot your password?</h1>
      <p className="mb-8 mt-3 text-[16px] text-muted">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <ForgotForm action={forgotPassword} />
    </>
  );
}
