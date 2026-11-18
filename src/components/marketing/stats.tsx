import { homeStats } from "@/lib/public-stats";
import { CountUp, Reveal } from "@/components/motion";

/** Knotfy's own numbers once they're big enough; true product facts until then. */
export async function StatsSection() {
  const stats = await homeStats();
  return (
    <section className="mx-auto max-w-[1080px] px-5 py-24 sm:px-8 sm:py-32">
      <div className="grid grid-cols-1 gap-12 text-center md:grid-cols-3">
        {stats.map((x, i) => (
          <Reveal key={x.label} delay={i * 100}>
            <p className="text-[64px] font-semibold leading-none tracking-[-0.05em] text-ink sm:text-[80px]"><CountUp value={x.value} prefix={x.prefix} suffix={x.suffix} /></p>
            <p className="mx-auto mt-4 max-w-[260px] text-[17px] leading-snug text-ink-2">{x.label}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
