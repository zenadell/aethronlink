import Link from "next/link";
import { db } from "@/lib/db";
import { aiOn } from "@/lib/ai";
import { PosterUploader } from "@/components/posters/uploader";
import { loadStarterTemplates, setPostersLive } from "./actions";
import { featureOn } from "@/lib/features";
import { posterMonthStats } from "@/lib/posters/credits";
import { qwenOn } from "@/lib/posters/painters";

export const dynamic = "force-dynamic";
// Server actions on this page run the one-off vision draft and the poster-tools service (a sleeping free Space can take a minute to wake).
export const maxDuration = 300;
export const metadata = { title: "Poster templates · Admin" };

export default async function PostersAdmin() {
  const rows = await db.posterTemplate.findMany({ where: { status: { not: "library" } }, orderBy: [{ status: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, category: true, sizes: true, mode: true, status: true, updatedAt: true } });
  const live = rows.filter((r) => r.status === "live").length;
  const [m, isLive, inLibrary] = await Promise.all([posterMonthStats(), featureOn("posters"), db.posterTemplate.count({ where: { status: "library" } })]);
  const rate = Number(process.env.NGN_PER_USD) || 1550; // for the margin estimate only
  const costNgn = Math.round(m.costUsd * rate);
  const revenueNgn = Math.round(m.packRevenue / 100);
  const ngn = (n: number) => "₦" + n.toLocaleString("en");
  const tiles: [string, string][] = [
    ["Credits used", m.used.toLocaleString("en")],
    ["AI spend", `$${m.costUsd.toFixed(2)} · ${ngn(costNgn)}`],
    ["Packs sold", `${m.packsSold} · ${ngn(revenueNgn)}`],
    ["Packs minus AI spend", ngn(revenueNgn - costNgn)],
  ];
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-muted">Studio · poster maker</p>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Poster templates</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Upload finished designs (Canva downloads, saved references). Each one is converted once into an editable, layered template. Sellers&apos; details fill the role layers; the design itself never changes unless they ask.</p>
      </div>

      <section className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-[26px] p-5 sm:p-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${isLive ? "bg-brand" : "bg-[#c9c9c4]"}`} />
            <h2 className="text-[17px] font-semibold">Poster maker is {isLive ? "live for sellers" : "off (sellers see “coming soon”)"}</h2>
          </div>
          <p className="mt-1 text-[13px] text-muted">{isLive ? "Sellers can design posters, ask for changes and buy credit packs." : "Only admins can use it, so you can test before launch. Nothing is charged to sellers while it's off."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {!isLive && <Link href="/dashboard/studio?tab=poster&as=seller" className="inline-flex h-10 items-center rounded-full bg-black/[.06] px-5 text-[13.5px] font-semibold text-ink">See what sellers see</Link>}
        <form action={setPostersLive}>
          <input type="hidden" name="on" value={isLive ? "0" : "1"} />
          <button className={`h-10 rounded-full px-5 text-[13.5px] font-semibold ${isLive ? "bg-black/[.06] text-ink" : "bg-brand text-white"}`}>{isLive ? "Switch off (coming soon)" : "Switch on for sellers"}</button>
        </form>
        </div>
      </section>

      <Link href="/admin/posters/showcase" className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-[26px] p-5 transition hover:shadow-[0_0_0_1.5px_var(--brand)] sm:p-6">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold">Showcase · the upgrade pop-up example</h2>
          <p className="mt-1 text-[13px] text-muted">Pick a library design, generate a Knotfy version with the AI redesign next to a Signature one, and publish it to show Starter sellers what Pro gets.</p>
        </div>
        <span className="inline-flex h-10 items-center rounded-full bg-black/[.06] px-5 text-[13.5px] font-semibold text-ink">Open showcase →</span>
      </Link>

      <Link href="/admin/posters/library" className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-[26px] p-5 transition hover:shadow-[0_0_0_1.5px_var(--brand)] sm:p-6">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold">Poster library · {inLibrary.toLocaleString("en")} designs</h2>
          <p className="mt-1 text-[13px] text-muted">Bulk import: drop hundreds of posters or a ZIP, or paste a Pinterest board link. Labelled automatically.</p>
        </div>
        <span className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white">Open library →</span>
      </Link>

      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-semibold">Poster money this month</h2>
          <span className="text-[13px] text-muted">Free painter (Qwen): {qwenOn() ? "on" : "off"} · {ngn(rate)}/$</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.07)]"><p className="text-[12px] text-muted">{k}</p><p className="mt-1 text-[17px] font-semibold">{v}</p></div>
          ))}
        </div>
        {m.byProvider.length > 0 && <p className="mt-3 text-[12.5px] text-muted">By painter: {m.byProvider.map((p) => `${p.provider} ${p.credits} credits ($${p.costUsd.toFixed(2)})`).join(" · ")}</p>}
        <p className="mt-1 text-[12px] text-faint">AI spend covers every poster credit, including monthly plan allowances. Plan revenue is on the Money page.</p>
      </section>

      <PosterUploader aiOn={aiOn()} />

      <form action={loadStarterTemplates} className="flex flex-wrap items-center gap-3">
        <button className="h-10 rounded-full bg-brand px-5 text-[13.5px] font-semibold text-white">Add starter templates (live)</button>
        <span className="text-[13px] text-muted">Puts 2 ready-made original designs live so sellers can make posters right away.</span>
      </form>

      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Templates</h2><span className="text-[13px] text-muted">{live} live · {rows.length - live} draft</span></div>
        {!rows.length ? <p className="mt-6 text-center text-[13.5px] text-muted">No templates yet. Upload a design above to start.</p> : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {rows.map((t) => (
              <Link key={t.id} href={`/admin/posters/${t.id}`} className="group overflow-hidden rounded-[18px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07)] transition hover:shadow-[0_0_0_1px_rgba(17,24,20,.14),0_10px_24px_-14px_rgba(0,0,0,.3)]">
                <div className="bg-[#efece6]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/poster?template=${t.id}&scale=0.35&v=${t.updatedAt.getTime()}`} alt="" loading="lazy" className="w-full" />
                </div>
                <div className="p-3">
                  <p className="truncate text-[13.5px] font-medium">{t.name}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${t.status === "live" ? "bg-brand-soft text-brand-ink" : "bg-black/[.05] text-muted"}`}>{t.status === "live" ? "Live" : "Draft"}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${t.mode === "licensed" ? "bg-warn-soft text-warn" : "bg-[#eef5ff] text-[#0a6fd6]"}`}>{t.mode === "licensed" ? "Licensed" : "Original"}</span>
                    <span className="rounded-full bg-black/[.05] px-2 py-0.5 text-[11px] text-muted">{t.category}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
