import { AuthForm } from "@/components/auth-form";
import { signup } from "../actions";

export const metadata = { title: "Create your free link · AethronLink" };

export default async function Page({ searchParams }: { searchParams: Promise<{ claim?: string }> }) {
  const claim = (await searchParams).claim?.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
  return (
    <>
      <h1 className="font-display text-[40px] font-semibold leading-none">{claim ? <><span className="text-gradient">Claim </span><span className="font-serif-i text-money">/{claim}</span></> : <><span className="text-gradient">Claim your </span><span className="font-serif-i text-money">link.</span></>}</h1>
      <p className="mb-9 mt-4 text-ink-2">Free forever for one link. No card needed. Takes about a minute.</p>
      <AuthForm mode="signup" action={signup} claim={claim} />
    </>
  );
}
