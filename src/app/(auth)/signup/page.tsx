import { AuthForm } from "@/components/auth-form";
import { googleEnabled } from "@/lib/google";
import { signup } from "../actions";

export const metadata = { title: "Create your free account · Knotfy" };

export default async function Page({ searchParams }: { searchParams: Promise<{ claim?: string }> }) {
  const claim = (await searchParams).claim?.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
  return <AuthForm mode="signup" action={signup} claim={claim} googleOn={googleEnabled()} />;
}
