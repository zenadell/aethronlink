import Link from "next/link";
import { Mark } from "@/components/ui";

/**
 * Centred, quiet, confident: one column, the mark on top, a soft green aura behind it.
 * Nothing competes with the form.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-[#fbfbfa]">
      {/* aura */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[-320px] mx-auto h-[640px] w-[min(1100px,140vw)] rounded-full bg-[radial-gradient(closest-side,rgba(0,196,106,.22),rgba(0,196,106,.08)_55%,transparent)] blur-2xl" />
      <div aria-hidden className="pointer-events-none absolute -left-40 bottom-[-200px] h-[420px] w-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(10,132,255,.10),transparent)] blur-2xl" />
      <div aria-hidden className="pointer-events-none absolute -right-40 bottom-[-160px] h-[420px] w-[480px] rounded-full bg-[radial-gradient(closest-side,rgba(123,97,255,.09),transparent)] blur-2xl" />

      <header className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" aria-label="Knotfy home" className="flex items-center gap-2">
          <Mark size={26} />
          <span className="text-[19px] font-extrabold tracking-[-0.055em] text-ink">knotfy</span>
        </Link>
        <Link href="/" className="rounded-full px-3 py-1.5 text-[13.5px] text-muted transition hover:bg-black/[.04] hover:text-ink">Back to site</Link>
      </header>

      <main className="relative z-10 flex flex-1 items-start justify-center px-5 pb-16 pt-6 sm:items-center sm:pt-0">
        <div className="w-full max-w-[400px]">
          <div className="mb-7 flex justify-center">
            <span className="relative">
              <span aria-hidden className="absolute inset-[-14px] rounded-[28px] bg-[#00c46a]/15 blur-xl" />
              <span className="relative block"><Mark size={56} /></span>
            </span>
          </div>
          {children}
        </div>
      </main>

      <footer className="relative z-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-5 pb-6 text-[12.5px] text-faint">
        <span>© {new Date().getFullYear()} Knotfy</span>
        <Link href="/privacy" className="hover:text-ink">Privacy</Link>
        <Link href="/terms" className="hover:text-ink">Terms</Link>
        <span>Not affiliated with WhatsApp or Meta</span>
      </footer>
    </div>
  );
}
