import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Page not found · Knotfy" };

/** Every missing page lands here instead of the framework's default 404 screen. */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#f6f6f3] px-4 py-10">
      <div className="w-full max-w-md text-center">
        <Link href="/" className="inline-flex"><Logo size={34} /></Link>
        <div className="glass-card mt-8 rounded-[28px] p-8">
          <p className="text-[13px] font-medium uppercase tracking-[.12em] text-brand">Page not found</p>
          <h1 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.03em]">This link doesn&apos;t lead anywhere</h1>
          <p className="mt-3 text-[14.5px] text-muted">It may have been moved, or the address has a typo. If you were paying, your payment is safe: check your dashboard.</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href="/dashboard" className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-[14px] font-semibold text-white">Go to my dashboard</Link>
            <Link href="/" className="inline-flex h-11 items-center justify-center rounded-full bg-black/[.05] px-5 text-[14px] font-medium">Knotfy home</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
