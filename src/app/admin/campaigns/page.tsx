import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { createCampaign, updateCampaign } from "./actions";
import { SubmitButton } from "@/components/admin/submit-button";

export const dynamic = "force-dynamic";

/** Campaign links: one link per post or partner, with its own offer, spot limit and results. */
export default async function AdminCampaigns() {
  await requireAdmin();
  const app = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
  const list = await db.campaign.findMany({ orderBy: { createdAt: "desc" } });
  const now = new Date();
  const stats = await Promise.all(list.map(async (c) => {
    const [signups, pages, offers, paid] = await Promise.all([
      db.user.count({ where: { campaign: c.code } }),
      db.user.count({ where: { campaign: c.code, links: { some: {} } } }),
      db.user.count({ where: { campaign: c.code, campaignAt: { not: null } } }),
      db.user.count({ where: { campaign: c.code, plan: "seller", planExpiresAt: { gt: now } } }),
    ]);
    return { signups, pages, offers, paid };
  }));
  const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:p-6";
  const input = "h-10 w-full rounded-[12px] bg-black/[.04] px-3 text-[14px] outline-none focus:bg-black/[.06]";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold">Campaigns</h1>
        <p className="text-[13.5px] text-muted">A link for each post or partner (knotfy.com/go/name). See what each one brings, and give the first sellers an offer. When the spots run out, the link keeps working and offers the normal 7-day trial instead.</p>
      </div>

      <form action={createCampaign} className={`${card} grid gap-3 sm:grid-cols-2`}>
        <p className="text-[15px] font-semibold sm:col-span-2">New campaign link</p>
        <label className="text-[12.5px] text-muted">Name (for you)<input name="name" placeholder="Precious's Facebook post #1" className={`${input} mt-1`} /></label>
        <label className="text-[12.5px] text-muted">Link: knotfy.com/go/…<input name="code" required placeholder="precious1" className={`${input} mt-1`} /></label>
        <label className="text-[12.5px] text-muted">Offer
          <select name="tier" defaultValue="pro" className={`${input} mt-1`}><option value="pro">Pro free</option><option value="business">Business free</option><option value="">No offer (tracking only)</option></select>
        </label>
        <label className="text-[12.5px] text-muted">Days free<input name="days" type="number" defaultValue={30} min={0} max={90} className={`${input} mt-1`} /></label>
        <label className="text-[12.5px] text-muted">Spots (first N sellers)<input name="cap" type="number" defaultValue={20} min={0} className={`${input} mt-1`} /></label>
        <label className="text-[12.5px] text-muted">Ends on (optional)<input name="endsAt" type="date" className={`${input} mt-1`} /></label>
        <SubmitButton className="h-11 rounded-full bg-ink text-[14px] font-semibold text-white sm:col-span-2">Create link</SubmitButton>
      </form>

      {list.map((c, i) => {
        const s = stats[i];
        const left = Math.max(0, c.cap - s.offers);
        const ended = !!c.endsAt && c.endsAt < now;
        const state = !c.active ? "Paused" : !c.tier ? "Tracking only" : ended ? "Ended" : left === 0 ? "Full: trial only" : `${left} of ${c.cap} spots left`;
        return (
          <section key={c.id} className={card}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[15.5px] font-semibold">{c.name}</p>
                <p className="mt-0.5 select-all break-all font-mono text-[13px] text-brand">{app}/go/{c.code}</p>
                <p className="mt-1 text-[12.5px] text-muted">{c.tier ? `${c.days} days of ${c.tier === "business" ? "Business" : "Pro"} free` : "No offer"} · {state}{c.endsAt ? ` · ends ${c.endsAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}</p>
              </div>
              <div className="flex gap-2">
                <form action={updateCampaign}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="more" /><input type="hidden" name="add" value="20" /><SubmitButton className="h-9 rounded-full bg-black/[.05] px-3 text-[12.5px] font-medium">+20 spots</SubmitButton></form>
                <form action={updateCampaign}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="toggle" /><SubmitButton className="h-9 rounded-full bg-black/[.05] px-3 text-[12.5px] font-medium">{c.active ? "Pause offer" : "Resume offer"}</SubmitButton></form>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-5 gap-2 text-center">
              {[["Visits", c.clicks], ["Sign-ups", s.signups], ["Pages", s.pages], ["Offers on", s.offers], ["Paying", s.paid]].map(([k, v]) => (
                <div key={String(k)} className="rounded-[14px] bg-black/[.035] px-1 py-2.5"><p className="text-[18px] font-semibold tabular-nums">{v}</p><p className="text-[11px] text-muted">{k}</p></div>
              ))}
            </div>
          </section>
        );
      })}
      {!list.length && <p className="text-center text-[13.5px] text-muted">No campaign links yet.</p>}
    </div>
  );
}
