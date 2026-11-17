import Link from "next/link";
import { Logo } from "@/components/ui";

/** Simple, readable layout for legal pages. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#f5f5f7]">
      <header className="border-b border-black/[.06] bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-5">
          <Link href="/" aria-label="Knotfy home"><Logo size={26} /></Link>
          <nav className="flex gap-4 text-[13.5px] text-muted"><Link href="/privacy" className="hover:text-ink">Privacy</Link><Link href="/terms" className="hover:text-ink">Terms</Link></nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="text-[36px] font-semibold tracking-[-0.04em]">{title}</h1>
        <p className="mt-2 text-[14px] text-muted">Last updated {updated}</p>
        <article className="mt-8 space-y-6 rounded-[24px] bg-white p-6 text-[15px] leading-relaxed text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.05)] sm:p-9 [&_h2]:mt-8 [&_h2]:text-[19px] [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
          {children}
        </article>
      </main>
    </div>
  );
}
