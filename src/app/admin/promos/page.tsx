import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { DesignStatus, EditPromo, PromoForm, type PromoRow } from "@/components/admin/promo-form";
import { deletePromo, setPromoLive } from "./actions";

export const dynamic = "force-dynamic";
const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:p-6";
const WHERE: Record<string, string> = { both: "Website + dashboard", site: "Website", dashboard: "Seller dashboard" };

export default async function AdminPromos() {
  await requireAdmin();
  const rows = await db.promo.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, title: true, body: true, ctaLabel: true, ctaHref: true, audience: true, delaySec: true, endsAt: true, active: true, views: true, clicks: true, updatedAt: true, design: true, designError: true } });
  const withImg = new Set((await db.promo.findMany({ where: { image: { not: null } }, select: { id: true } })).map((r) => r.id));
  const now = Date.now();
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div><h1 className="text-[28px] font-semibold">Offer pop-ups</h1><p className="text-[13.5px] text-muted">A poster that pops up a few seconds after someone arrives, with a button to the offer. Each person sees each offer once. One offer can be live on the website and another for sellers in their dashboard.</p></div>
      <section className={card}><h2 className="mb-3 text-[16px] font-semibold">New offer</h2><PromoForm /></section>
      {rows.map((r) => {
        const p: PromoRow = { id: r.id, title: r.title, body: r.body, ctaLabel: r.ctaLabel, ctaHref: r.ctaHref, audience: r.audience, delaySec: r.delaySec, endsAt: r.endsAt ? r.endsAt.toISOString().slice(0, 10) : "", hasImage: withImg.has(r.id), v: r.updatedAt.getTime() };
        const ended = r.endsAt && r.endsAt.getTime() < now;
        return (
          <section key={r.id} className={`${card} flex flex-col gap-4 sm:flex-row`}>
            {p.hasImage ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/promo/${r.id}/image?v=${p.v}`} alt="" className="w-full shrink-0 rounded-[18px] bg-black/5 sm:w-[180px]" /> : <div className="grid aspect-[4/5] w-full shrink-0 place-items-center rounded-[18px] bg-black/[.04] text-[12px] text-muted sm:w-[180px]">{r.design === "working" ? "Designing…" : "Text only"}</div>}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><p className="text-[16px] font-semibold">{r.title}</p><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.active && !ended ? "bg-brand-soft text-brand" : "bg-black/[.06] text-muted"}`}>{ended ? "Ended" : r.active ? "Live" : "Off"}</span></div>
              {r.body && <p className="mt-1 text-[13.5px] text-ink-2">{r.body}</p>}
              <p className="mt-2 text-[12.5px] text-muted">{WHERE[r.audience]} · after {r.delaySec}s · button “{r.ctaLabel}” → {r.ctaHref}{r.endsAt ? ` · ends ${r.endsAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}</p>
              <DesignStatus state={r.design} error={r.designError} />
              <p className="mt-1 text-[12.5px] text-muted">Seen {r.views} · tapped {r.clicks}{r.views ? ` (${Math.round((r.clicks / r.views) * 100)}%)` : ""}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <form action={setPromoLive}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="on" value={r.active ? "0" : "1"} /><button className={`h-9 rounded-full px-4 text-[13px] font-semibold ${r.active ? "bg-black/[.05] text-ink" : "bg-brand text-white"}`}>{r.active ? "Switch off" : "Go live"}</button></form>
                <EditPromo p={p} />
                {r.active && <a href={`/?promo=${r.id}`} target="_blank" className="h-9 rounded-full px-3 text-[13px] leading-9 text-brand">See it on the website ↗</a>}
                <form action={deletePromo}><input type="hidden" name="id" value={r.id} /><button className="h-9 rounded-full px-3 text-[13px] text-danger">Delete</button></form>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
