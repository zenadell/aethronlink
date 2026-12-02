import Link from "next/link";
import { featuredSellers, type FeaturedCard } from "@/lib/featured";
import { Avatar } from "@/components/avatar";

/** One featured seller: cover, profile picture, name, three products, and their page one tap away. */
export function FeaturedSellerCard({ c }: { c: FeaturedCard }) {
  return (
    <Link href={`/p/${c.slug}`} className="group block overflow-hidden rounded-[28px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.06),0_30px_60px_-36px_rgba(17,24,20,.45)] transition duration-500 ease-[cubic-bezier(.16,1,.3,1)] hover:-translate-y-1 hover:shadow-[0_0_0_1px_rgba(17,24,20,.08),0_40px_70px_-36px_rgba(17,24,20,.5)]">
      <div className="relative h-[170px] overflow-hidden bg-[#f1f1ee]">
        {c.cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/photo/${c.cover}`} alt={`${c.title} cover`} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0a7d48] backdrop-blur">Featured</span>
      </div>
      <div className="px-5 pb-5">
        <div className="-mt-9 flex items-end gap-3">
          <span className="relative z-10 rounded-full bg-white p-1 shadow-[0_10px_24px_-12px_rgba(0,0,0,.5)]"><Avatar name={c.title} src={c.logo ? `/api/photo/${c.logo}` : null} size={64} ring /></span>
        </div>
        <p className="mt-3 truncate text-[18px] font-semibold tracking-[-0.02em] text-ink">{c.title}</p>
        {c.line && <p className="truncate text-[13px] text-muted">{c.line}</p>}
        {c.products.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {c.products.map((id) => (
              <div key={id} className="aspect-square overflow-hidden rounded-[12px] bg-black/[.04]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photo/${id}`} alt="" loading="lazy" className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex items-center justify-between border-t border-black/[.06] pt-3.5">
          <span className="truncate text-[12.5px] text-[#0a7d48]">knotfy.com/{c.slug}</span>
          <span className="text-[13.5px] font-semibold text-ink transition group-hover:translate-x-0.5">View page →</span>
        </div>
      </div>
    </Link>
  );
}

/** Right under the hero: real sellers' pages, so visitors see what they'd get before scrolling anywhere. */
export async function FeaturedSellers() {
  const { cards } = await featuredSellers().catch(() => ({ cards: [] as FeaturedCard[], live: false }));
  if (!cards.length) return null;
  return (
    <section className="relative py-14 sm:py-20">
      <div className="mx-auto max-w-[1180px] px-4 sm:px-8">
        <div className="flex flex-col items-center text-center">
          <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#0a9f5c]">Featured on Knotfy</p>
          <h2 className="mt-2 text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[42px]">Real sellers. Real pages.</h2>
          <p className="mt-2 max-w-md text-[15.5px] text-muted">Tap one to see exactly what your buyers would see.</p>
        </div>
        <div className={`mx-auto mt-9 grid gap-5 ${cards.length === 1 ? "max-w-[380px]" : cards.length === 2 ? "max-w-[780px] sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
          {cards.map((c) => <FeaturedSellerCard key={c.slug} c={c} />)}
        </div>
      </div>
    </section>
  );
}
