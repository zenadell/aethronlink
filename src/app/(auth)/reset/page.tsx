import Link from "next/link";
import { ResetForm } from "@/components/auth-form";
import { readToken } from "@/lib/tokens";
import { resetPassword } from "../actions";

export const metadata = { title: "Choose a new password · AethronLink" };

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const t = (await searchParams).t ?? "";
  const valid = !!(await readToken("reset", t));
  return (
    <>
      <h1 className="text-[36px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink sm:text-[40px]">{valid ? "Choose a new password" : "This link has expired"}</h1>
      <p className="mb-8 mt-3 text-[16px] text-muted">{valid ? "Use at least 8 characters. You'll be signed in right after." : "Reset links work for one hour, once. Request a fresh one."}</p>
      {valid ? <ResetForm action={resetPassword} token={t} /> : <Link href="/forgot" className="flex h-[52px] w-full items-center justify-center rounded-full bg-ink text-[15.5px] font-semibold text-white">Send a new link</Link>}
    </>
  );
}
