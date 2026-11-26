import { AuthForm } from "@/components/auth-form";
import { googleEnabled } from "@/lib/google";
import { signup } from "../actions";
import Link from "next/link";
import { launchNow } from "@/lib/launch";

export const metadata = { title: "Create your free account · Knotfy" };

export default async function Page({ searchParams }: { searchParams: Promise<{ claim?: string }> }) {
  const claim = (await searchParams).claim?.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
  const l = await launchNow();
  return (
    <>
      {l.soon && (
        <div className="mx-auto mb-4 max-w-[420px] rounded-2xl bg-[#06140c] px-4 py-3 text-[13.5px] text-white/80">
          <b className="font-semibold text-white">Knotfy opens {l.at ? `on ${new Date(l.at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : "soon"}.</b> Only invited testers can create an account now. <Link href="/" className="font-medium text-[#00c46a]">Join the waiting list →</Link>
        </div>
      )}
      <AuthForm mode="signup" action={signup} claim={claim} googleOn={googleEnabled()} />
    </>
  );
}
