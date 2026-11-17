import { ForgotForm } from "@/components/auth-form";
import { forgotPassword } from "../actions";

export const metadata = { title: "Reset your password · Knotfy" };

export default function Page() {
  return <ForgotForm action={forgotPassword} />;
}
