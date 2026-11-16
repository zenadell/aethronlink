import Link from "next/link";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link href="/"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</div>
        <p className="text-xs text-muted">Not affiliated with WhatsApp or Meta.</p>
      </div>
      <aside className="relative hidden overflow-hidden bg-ink lg:block">
        <div className="grain absolute inset-0" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <div className="mb-10 max-w-md rounded-2xl border border-white/10 bg-white/[.04] p-5 backdrop-blur">
            <div className="flex items-center justify-between text-xs text-white/50">
              <span>This week · by channel</span><span>Revenue</span>
            </div>
            {[
              ["Instagram bio", "₦186,500", 92],
              ["WhatsApp Status", "₦94,000", 51],
              ["TikTok video", "₦22,000", 14],
            ].map(([n, v, w]) => (
              <div key={n as string} className="mt-4">
                <div className="flex justify-between text-sm"><span className="text-white/80">{n}</span><span className="tabular font-medium">{v}</span></div>
                <div className="mt-1.5 h-1.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-signal" style={{ width: `${w}%` }} /></div>
              </div>
            ))}
            <p className="mt-4 text-[11px] text-white/40">Illustration</p>
          </div>
          <p className="font-display max-w-md text-[32px] font-semibold leading-[1.1]">Stop guessing which post sells. Start knowing.</p>
        </div>
      </aside>
    </div>
  );
}
