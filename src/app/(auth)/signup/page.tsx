import { AuthForm } from "@/components/auth-form";
import { signup } from "../actions";

export const metadata = { title: "Create your free link · AethronLink" };

export default async function Page({ searchParams }: { searchParams: Promise<{ claim?: string }> }) {
  const claim = (await searchParams).claim?.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
  return (
    <>
      <h1 className="font-display text-3xl font-semibold">{claim ? <>Claim <span className="text-brand">/{claim}</span></> : "Claim your link"}</h1>
      <p className="mb-8 mt-2 text-muted">Free forever for one link. No card needed. Takes about a minute.</p>
      <AuthForm mode="signup" action={signup} claim={claim} />
    </>
  );
}
