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
      <aside className="relative m-3 hidden overflow-hidden rounded-[36px] bg-gradient-to-br from-[#e9f7ef] via-[#f2f6fb] to-[#eef1ff] lg:block">
        <div className="bg-grid absolute inset-0" />
        <div className="aurora" aria-hidden>
          <span className="left-[10%] top-[20%] h-[360px] w-[420px] bg-brand/50" />
          <span className="right-[0%] top-[45%] h-[320px] w-[380px] bg-violet/40 [animation-delay:-7s]" />
        </div>
        <div className="relative flex h-full flex-col justify-center gap-16 p-12">
          <div className="float lg mx-auto w-full max-w-[400px] rounded-[28px] p-6">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-medium text-muted">This week · revenue</p>
              <span className="rounded-full bg-signal text-white px-2 py-0.5 text-[11px] font-semibold">+₦25,000</span>
            </div>
            <p className="mt-2 text-[42px] font-semibold leading-none tracking-[-0.045em] text-ink">₦302,500</p>
            {([["ig", "Instagram bio", "₦186,500", 92], ["status", "WhatsApp Status", "₦94,000", 51], ["tt", "TikTok video", "₦22,000", 14]] as const).map(([k, n, v, w]) => (
              <div key={k} className="mt-4 flex items-center gap-3">
                <ChannelIcon k={k} size={30} />
                <div className="flex-1">
                  <div className="flex justify-between text-[13px]"><span className="text-ink-2">{n}</span><span className="font-medium tabular text-ink">{v}</span></div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-black/[.07]"><div className="h-full rounded-full" style={{ width: `${w}%`, background: channelColor(k) }} /></div>
                </div>
              </div>
            ))}
            <p className="mt-4 text-[11px] text-faint">Illustration</p>
          </div>
          <div>
            <p className="mx-auto max-w-md text-center text-[40px] font-semibold leading-[1.05] tracking-[-0.04em]"><span className="text-gradient">Stop guessing which post sells.</span> <span className="font-serif-i text-money">Start knowing.</span></p>
          </div>
        </div>
      </aside>
    </div>
  );
}
