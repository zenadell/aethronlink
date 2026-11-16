import { AuthForm } from "@/components/auth-form";
import { googleEnabled } from "@/lib/google";
import { signup } from "../actions";

export const metadata = { title: "Create your free account · AethronLink" };

export default async function Page({ searchParams }: { searchParams: Promise<{ claim?: string }> }) {
  const claim = (await searchParams).claim?.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
  return (
    <>
      {claim && <p className="mb-4 w-fit rounded-full bg-brand-soft px-3 py-1 text-[13px] font-medium text-brand-ink">Claiming /{claim}</p>}
      <h1 className="text-[36px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink sm:text-[40px]">Create your account</h1>
      <p className="mb-8 mt-3 text-[16px] text-muted">Free forever for one link. No card needed. About a minute.</p>
      <AuthForm mode="signup" action={signup} claim={claim} googleOn={googleEnabled()} />
    </>
  );
}
