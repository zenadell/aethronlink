import Link from "next/link";
import { homeStats, MARKET_SOURCES } from "@/lib/public-stats";
import { CountUp, Reveal } from "@/components/motion";

/**
 * The "everyone is already here" band. Knotfy's own numbers lead once they're big enough;
 * until then, sourced WhatsApp market numbers carry the point.
 */
export async function StatsSection() {
  const { stats, live } = await homeStats();
  return (
    <section className="px-3 py-4 sm:px-5">
      <div className="relative mx-auto max-w-[1180px] overflow-hidden rounded-[40px] bg-[#06140c] px-6 py-24 text-white sm:px-12 sm:py-32">
        <div className="pointer-events-none absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#00c46a]/25 blur-[120px]" aria-hidden />
        <div className="pointer-events-none absolute -bottom-48 -right-32 h-[520px] w-[520px] rounded-full bg-[#2a7fff]/20 blur-[120px]" aria-hidden />
        <Reveal className="relative mx-auto max-w-4xl text-center">
          <p className="text-[17px] font-semibold tracking-[-0.015em] text-[#3ee08f]">{live ? "Knotfy in numbers" : "The market is already here"}</p>
          <h2 className="mt-3 text-[40px] font-semibold leading-[1.03] tracking-[-0.05em] sm:text-[64px]">Your buyers are on WhatsApp. So are your competitors.</h2>
          <p className="mx-auto mt-6 max-w-[640px] text-[18px] leading-[1.5] text-white/65 sm:text-[20px]">Millions of businesses sell in chats every day, and almost none can say which post brought the money. The ones who can spend smarter, post smarter and grow faster.</p>
        </Reveal>
        <div className="relative mt-16 grid grid-cols-1 gap-4 md:grid-cols-3">
          {stats.map((x, i) => (
            <Reveal key={x.label} delay={i * 100} className="rounded-[28px] bg-white/[.06] p-8 text-center ring-1 ring-white/10 backdrop-blur">
              <p className="text-[64px] font-semibold leading-none tracking-[-0.055em] sm:text-[76px]">
                <CountUp value={x.value} prefix={x.prefix} suffix={x.suffix} className="bg-gradient-to-b from-white to-white/70 bg-clip-text text-transparent" />
              </p>
              <p className="mx-auto mt-4 max-w-[240px] text-[16px] leading-snug text-white/70">{x.label}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="relative mt-14 flex flex-col items-center gap-4 text-center">
          <p className="max-w-xl text-[19px] font-medium tracking-[-0.015em] text-white">The sellers who know their numbers win. Be one of them.</p>
          <Link href="/signup" className="flex h-12 items-center rounded-full bg-[#00c46a] px-7 text-[15px] font-semibold text-[#06140c] transition hover:bg-[#3ee08f] active:scale-[.98]">Start your 7-day free trial</Link>
          {!live && <p className="text-[11.5px] text-white/35">Sources: {MARKET_SOURCES}</p>}
        </Reveal>
      </div>
    </section>
  );
}
