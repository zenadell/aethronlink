import Link from "next/link";
import { Logo } from "@/components/ui";
import { ChannelIcon, channelColor } from "@/components/channel-icon";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="relative z-10 flex flex-col px-5 py-6 sm:px-10">
        <Link href="/"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</div>
        <p className="text-xs text-faint">Not affiliated with WhatsApp or Meta.</p>
      </div>
      <aside className="noise relative m-3 hidden overflow-hidden rounded-[32px] border border-white/10 lg:block">
        <div className="bg-grid absolute inset-0" />
        <div className="aurora" aria-hidden>
          <span className="left-[10%] top-[20%] h-[360px] w-[420px] bg-brand/50" />
          <span className="right-[0%] top-[45%] h-[320px] w-[380px] bg-violet/40 [animation-delay:-7s]" />
        </div>
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="float glass ml-auto w-full max-w-[380px] rounded-[24px] p-5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10.5px] uppercase tracking-[.16em] text-muted">This week · revenue</p>
              <span className="rounded-full bg-signal text-canvas px-2 py-0.5 text-[11px] font-semibold">+₦25,000</span>
            </div>
            <p className="font-display text-money mt-3 text-[40px] font-semibold leading-none">₦302,500</p>
            {([["ig", "Instagram bio", "₦186,500", 92], ["status", "WhatsApp Status", "₦94,000", 51], ["tt", "TikTok video", "₦22,000", 14]] as const).map(([k, n, v, w]) => (
              <div key={k} className="mt-4 flex items-center gap-3">
                <ChannelIcon k={k} size={30} />
                <div className="flex-1">
                  <div className="flex justify-between text-[13px]"><span className="text-ink-2">{n}</span><span className="font-medium tabular text-ink">{v}</span></div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-white/[.07]"><div className="h-full rounded-full" style={{ width: `${w}%`, background: channelColor(k), boxShadow: `0 0 12px ${channelColor(k)}` }} /></div>
                </div>
              </div>
            ))}
            <p className="mt-4 font-mono text-[10px] text-faint">ILLUSTRATION</p>
          </div>
          <div>
            <p className="font-display max-w-md text-[44px] font-semibold leading-[1.02]"><span className="text-gradient">Stop guessing which post sells.</span> <span className="font-serif-i text-money">Start knowing.</span></p>
          </div>
        </div>
      </aside>
    </div>
  );
}
