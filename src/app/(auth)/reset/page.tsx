import Link from "next/link";
import { ResetForm } from "@/components/auth-form";
import { readToken } from "@/lib/tokens";
import { resetPassword } from "../actions";

export const metadata = { title: "Choose a new password · Knotfy" };

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const t = (await searchParams).t ?? "";
  const valid = !!(await readToken("reset", t));
  return (
    <>
      <h1 className="text-center text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[32px]">{valid ? "Choose a new password" : "This link has expired"}</h1>
      <p className="mb-7 mt-2 text-center text-[15px] text-muted">{valid ? "Use at least 8 characters. You'll be signed in right after." : "Reset links work for one hour, once. Request a fresh one."}</p>
      {valid ? <ResetForm action={resetPassword} token={t} /> : <Link href="/forgot" className="flex h-[52px] w-full items-center justify-center rounded-full bg-[#00c46a] text-[15.5px] font-semibold text-[#06140c]">Send a new link</Link>}
    </>
  );
}
