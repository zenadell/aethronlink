import Link from "next/link";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { citySlug, getListings, listingCities } from "@/lib/explore";
import { Logo } from "@/components/ui";
import { CategoryGlyph } from "@/components/category-icon";

const chip = (on: boolean) => `whitespace-nowrap rounded-full px-4 py-2 text-[14px] transition ${on ? "bg-ink font-medium text-white" : "bg-white text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.08)] hover:text-ink hover:shadow-[0_0_0_1px_rgba(0,0,0,.16)]"}`;

export async function ExploreView({ category, city, q }: { category?: string; city?: string; q?: string }) {
  const [items, cities] = await Promise.all([getListings({ category, city, q }), listingCities()]);
  const base = category ? `/explore/${category}` : "/explore";
  const qs = (o: Record<string, string | undefined>) => { const p = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => v && p.set(k, v)); const s = p.toString(); return s ? `?${s}` : ""; };
  const heading = category ? `${categoryName(category)}${city ? ` in ${city}` : ""}` : city ? `Sellers in ${city}` : "Find trusted sellers on WhatsApp";
  // City filters are real pages (/explore/fashion/lagos), so Google and AI assistants can find and cite them.
  const placeHref = (c?: string, cat: string | undefined = category) => {
    const k = cat === "all" ? undefined : cat;
    return c ? `/explore/${k ?? "all"}/${citySlug(c)}` : k ? `/explore/${k}` : "/explore";
  };

  return (
    <div className="min-h-dvh bg-[#f5f5f7]">
      <header className="sticky top-0 z-30 border-b border-black/[.05] bg-white/70 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-5">
          <Link href="/" aria-label="Knotfy home"><Logo /></Link>
          <Link href="/signup?src=explore" className="rounded-full bg-ink px-4 py-2 text-[13.5px] font-medium text-white">List your business</Link>
        </div>
      </header>

      <section className="relative overflow-hidden bg-white pb-10 pt-14">
        <div className="wash live" aria-hidden>
          <span className="-left-[8%] top-[-30%] h-[420px] w-[520px] bg-[#c9f0dc]" />
          <span className="right-[-6%] top-[-10%] h-[380px] w-[480px] bg-[#d6e6ff]" />
        </div>
        <div className="relative mx-auto max-w-[1180px] px-5">
          <p className="text-[15px] font-semibold text-brand">Knotfy Explore</p>
          <h1 className="mt-2 max-w-3xl text-[38px] font-semibold leading-[1.04] tracking-[-0.045em] text-ink sm:text-[56px]">{heading}</h1>
          <p className="mt-3 max-w-xl text-[17px] text-muted">{items.length > 0 && (category || city)
            ? `${items.length} trusted ${category ? categoryName(category).toLowerCase() : ""} seller${items.length === 1 ? "" : "s"}${city ? ` in ${city}` : ""}, each with delivery, payment and refund terms up front. Chat straight on WhatsApp.`.replace("  ", " ")
            : "Real businesses with their delivery, payment and refund terms up front. Chat straight on WhatsApp."}</p>
          <p className="mt-2 max-w-xl text-[13.5px] text-faint">Part of <Link href="/" className="font-medium text-ink-2 underline-offset-2 hover:underline">Knotfy</Link>, the platform businesses use to sell on WhatsApp: a branded link, a trusted page and sales tracking.</p>
          <form action={base} className="mt-7 flex max-w-xl items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-[0_0_0_1px_rgba(0,0,0,.08),0_14px_40px_-18px_rgba(0,0,0,.25)]">
            {city && <input type="hidden" name="city" value={city} />}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-muted"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input name="q" defaultValue={q} placeholder="Search bags, cakes, shortlets, wigs…" aria-label="Search sellers" className="h-11 min-w-0 flex-1 bg-transparent text-[15.5px] outline-none placeholder:text-faint" />
            <button className="h-11 rounded-full bg-ink px-5 text-[14px] font-medium text-white">Search</button>
          </form>
        </div>
      </section>

      <nav aria-label="Categories" className="sticky top-16 z-20 border-b border-black/[.05] bg-[#f5f5f7]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1180px] gap-2 overflow-x-auto px-5 py-3 [scrollbar-width:none]">
          <Link href={placeHref(city, "all")} className={chip(!category)}>All</Link>
          {CATEGORIES.map((c) => <Link key={c.key} href={placeHref(city, c.key)} className={`${chip(category === c.key)} inline-flex items-center gap-1.5`}><CategoryGlyph category={c.key} size={16} className={category === c.key ? "" : "opacity-80"} />{c.name}</Link>)}
        </div>
      </nav>

      <main className="mx-auto max-w-[1180px] px-5 py-8">
        {cities.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2 text-[13.5px]">
            <span className="text-muted">City:</span>
            <Link href={`${placeHref()}${qs({ q })}`} className={`rounded-full px-3 py-1 ${!city ? "bg-white font-medium text-ink shadow-sm" : "text-muted hover:text-ink"}`}>Anywhere</Link>
            {cities.map((c) => <Link key={c} href={`${placeHref(c)}${qs({ q })}`} className={`rounded-full px-3 py-1 ${city === c ? "bg-white font-medium text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{c}</Link>)}
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded-[28px] bg-white p-12 text-center shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
            <p className="text-[20px] font-semibold tracking-[-0.02em]">No sellers here yet</p>
            <p className="mx-auto mt-2 max-w-sm text-muted">Sell {category ? categoryName(category).toLowerCase() : "something"}{city ? ` in ${city}` : ""}? Be the first one buyers find.</p>
            <Link href="/signup?src=explore" className="mt-6 inline-flex rounded-full bg-brand px-5 py-3 text-[14.5px] font-semibold text-white">List my business</Link>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((l) => (
              <li key={l.id} className="card-hover group flex flex-col overflow-hidden rounded-[26px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.05),0_10px_30px_-18px_rgba(0,0,0,.25)]">
                <Link href={`/p/${l.slug}?via=explore`} className="relative block aspect-[1200/630] overflow-hidden bg-[#eef1f4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/preview/${l.id}?v=${l.v}`} alt={l.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />
                  {l.sponsored && <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11.5px] font-semibold text-ink shadow backdrop-blur">Sponsored</span>}
                </Link>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-[12.5px] text-muted">{categoryName(l.category)}{l.city ? ` · ${l.city}` : ""}</p>
                  <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.02em] text-ink">{l.title}</h2>
                  <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-ink-2">{l.previewText || l.bio || "Chat to see what's available."}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11.5px]">
                    {l.chats30 >= 5 && <span className="rounded-full bg-brand-soft px-2 py-0.5 font-medium text-brand-ink">Active · {l.chats30} chats this month</span>}
                    {l.months >= 1 && <span className="rounded-full bg-black/[.05] px-2 py-0.5 text-ink-2">On Knotfy {l.months} mo</span>}
                  </div>
                  <div className="mt-auto flex gap-2 pt-5">
                    <Link href={`/p/${l.slug}?via=explore`} className="flex h-11 flex-1 items-center justify-center rounded-full bg-black/[.05] text-[14px] font-medium text-ink transition hover:bg-black/[.08]">View</Link>
                    <a href={`/${l.slug}/explore`} className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-brand text-[14px] font-semibold text-white shadow-[0_8px_20px_-10px_rgba(10,159,92,.8)]">Chat</a>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-10 text-center text-[12.5px] text-faint">Listings are reviewed by Knotfy. Always confirm details with the seller before paying. Not affiliated with WhatsApp or Meta.</p>
      </main>
    </div>
  );
}
