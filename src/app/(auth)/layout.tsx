import Link from "next/link";
import { Logo } from "@/components/ui";
import { ChannelIcon } from "@/components/channel-icon";

/** Split auth layout: a calm form column, and a live-feeling product scene on large screens. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-white lg:grid lg:grid-cols-[minmax(460px,1fr)_1.15fr]">
      {/* soft colour on phones, behind the form */}
      <div className="wash live lg:hidden" aria-hidden>
        <span className="-left-[20%] -top-[10%] h-[340px] w-[420px] bg-[#c9f0dc]" />
        <span className="-right-[25%] top-[0%] h-[300px] w-[380px] bg-[#d6e6ff]" />
      </div>

      <div className="relative z-10 flex min-h-dvh flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="AethronLink home"><Logo /></Link>
          <Link href="/" className="text-[13.5px] text-muted transition hover:text-ink">← Back to site</Link>
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">{children}</div>
        <p className="text-center text-[12px] text-faint lg:text-left">© AethronLink · Not affiliated with WhatsApp or Meta</p>
      </div>

      <aside className="relative m-3 hidden overflow-hidden rounded-[36px] bg-gradient-to-br from-[#dff5e9] via-[#eef3fb] to-[#ebe7ff] lg:block">
        <div className="wash live" aria-hidden>
          <span className="left-[5%] top-[8%] h-[420px] w-[460px] bg-[#b8edd2]" />
          <span className="right-[-5%] top-[38%] h-[380px] w-[420px] bg-[#cfe0ff]" />
          <span className="bottom-[-10%] left-[25%] h-[320px] w-[460px] bg-[#e7dcff]" />
        </div>

        <div className="relative flex h-full flex-col items-center justify-center px-10 py-14">
          {/* phone: a shared link with a rich preview, and the buyer's reply */}
          <div className="relative w-[330px]">
            <div className="rounded-[50px] bg-gradient-to-b from-[#ececf0] to-[#c9c9cf] p-[9px] shadow-[0_0_0_1px_rgba(0,0,0,.08),0_50px_90px_-30px_rgba(30,40,60,.45)]">
              <div className="overflow-hidden rounded-[42px] bg-[#efeae2]">
                <div className="flex items-center gap-3 bg-white/90 px-5 pb-3 pt-9 backdrop-blur">
                  <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] text-[14px] font-semibold text-white">A</div>
                  <div><p className="text-[14px] font-semibold text-ink">Amaka Bags</p><p className="text-[11.5px] text-brand">online</p></div>
                </div>
                <div className="space-y-2.5 px-3 py-4">
                  <div className="ml-auto w-[86%] overflow-hidden rounded-[14px] rounded-br-[4px] bg-[#d9fdd3] p-1 shadow-[0_1px_1px_rgba(0,0,0,.08)]">
                    <div className="overflow-hidden rounded-[10px] bg-[#cfe9c9]">
                      <div className="relative aspect-[1200/630] bg-gradient-to-br from-[#b97a46] via-[#8a4b22] to-[#4e2610]">
                        <div className="absolute left-1/2 top-[22%] h-[60%] w-[34%] -translate-x-1/2 rounded-t-[14px] rounded-b-[22px] bg-gradient-to-b from-[#a8622f] to-[#5c2d12] shadow-[0_10px_20px_rgba(0,0,0,.35)]" />
                        <div className="absolute left-1/2 top-[8%] h-[22%] w-[20%] -translate-x-1/2 rounded-t-full border-[5px] border-b-0 border-[#5c2d12]" />
                      </div>
                      <div className="px-2.5 py-2">
                        <p className="text-[12.5px] font-semibold text-[#111b21]">Handmade leather totes</p>
                        <p className="text-[11px] leading-snug text-[#54656f]">New stock. Delivery across Lagos in 24h.</p>
                        <p className="text-[10.5px] text-[#8696a0]">aethronlink.com</p>
                      </div>
                    </div>
                    <p className="px-1.5 pb-0.5 pt-1 text-[12px] text-[#027eb5]">aethronlink.com/amaka/status</p>
                  </div>
                  <div className="w-[78%] rounded-[14px] rounded-bl-[4px] bg-white px-3 py-2 text-[13px] leading-snug text-ink shadow-[0_1px_1px_rgba(0,0,0,.08)]">
                    Hi! I want the brown one 😍
                    <span className="mt-1 block w-fit rounded bg-brand-soft px-1.5 font-mono text-[10.5px] font-medium text-brand-ink">ref ST-K7Q2</span>
                  </div>
                </div>
                <div className="h-10" />
              </div>
            </div>

            {/* floating glass notes */}
            <div className="lg float absolute -left-44 bottom-[10%] w-[210px] rounded-[22px] p-4">
              <p className="text-[12px] font-medium text-muted">This week</p>
              <p className="mt-0.5 text-[26px] font-semibold tracking-[-0.03em] text-ink">₦302,500</p>
              <p className="text-[12px] font-medium text-brand">▲ 24% from Status</p>
            </div>
            <div className="lg float-slow absolute -right-40 top-[6%] flex w-[230px] items-center gap-3 rounded-[22px] p-3.5">
              <ChannelIcon k="status" size={38} />
              <div><p className="text-[12px] text-muted">New chat · ST-K7Q2</p><p className="text-[14px] font-semibold text-ink">from WhatsApp Status</p></div>
            </div>
          </div>

          <p className="mt-14 max-w-[440px] text-center text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink">Every chat, tagged with the post that brought it.</p>
          <p className="mt-3 text-center text-[15px] text-muted">Links that open WhatsApp, look great when shared, and survive bans.</p>
        </div>
      </aside>
    </div>
  );
}
