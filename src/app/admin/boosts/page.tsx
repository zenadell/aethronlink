import Link from "next/link";
import { db } from "@/lib/db";
import { boostResults } from "@/lib/boost";
import { naira } from "@/components/admin/viz";
import { CopyButton } from "@/components/copy";
import { updateBoost } from "../actions";

export const dynamic = "force-dynamic";
const TABS = [["queued", "To launch"], ["live", "Live"], ["completed", "Finished"], ["rejected", "Refunded"]] as const;
const fmt = (d: Date | null) => (d ? d.toLocaleDateString("en", { day: "numeric", month: "short" }) : "–");

export default async function Boosts({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab ?? "queued";
  const [list, counts] = await Promise.all([
    db.boost.findMany({ where: { status: tab }, orderBy: { paidAt: "asc" }, include: { user: { select: { id: true, name: true, email: true } }, link: { select: { slug: true, title: true, city: true, id: true } } } }),
    db.boost.groupBy({ by: ["status"], _count: true }),
  ]);
  const results = await Promise.all(list.map((b) => boostResults(b.channelId)));
  const channels = await db.channel.findMany({ where: { id: { in: list.map((b) => b.channelId ?? "") } }, select: { id: true, key: true } });
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  // Top of Explore sales (no ad spend: all revenue).
  const promos = await db.explorePromo.findMany({ orderBy: { createdAt: "desc" }, take: 15 });
  const promoLinks = await db.link.findMany({ where: { id: { in: promos.map((p) => p.linkId) } }, select: { id: true, title: true, slug: true } });
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
  const promoMonth = await db.explorePromo.aggregate({ where: { createdAt: { gte: monthStart } }, _sum: { price: true }, _count: true });

  return (
    <div className="space-y-5">
      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-semibold">Top of Explore sales</h2>
          <span className="text-[13px] text-muted">This month: {promoMonth._count} · {naira(promoMonth._sum.price ?? 0)}</span>
        </div>
        {!promos.length ? <p className="mt-2 text-[13px] text-muted">None yet. Listed sellers can buy it on their Promote page (₦2,000 for 7 days, ₦6,000 for 30).</p> : (
          <ul className="mt-3 divide-y divide-black/[.06] text-[13px]">
            {promos.map((p) => { const l = promoLinks.find((x) => x.id === p.linkId); return (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{l ? <a href={`${app}/p/${l.slug}`} target="_blank" className="font-medium text-ink">{l.title}</a> : "Removed link"} · {p.days} days</span>
                <span className="text-muted">{naira(p.price)} · until {fmt(p.endsAt)}</span>
              </li>
            ); })}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-[34px] font-semibold leading-none tracking-[-0.04em]">Boosts</h1><p className="mt-2 text-[14px] text-muted">Launch each paid Boost in Meta Ads Manager using its tracked link, then mark it live here.</p></div>
        <div className="inline-flex rounded-full bg-white p-1 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
          {TABS.map(([k, l]) => <Link key={k} href={`?tab=${k}`} className={`rounded-full px-3.5 py-1.5 text-[13px] ${tab === k ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}>{l} <span className="opacity-60">{counts.find((c) => c.status === k)?._count ?? 0}</span></Link>)}
        </div>
      </div>

      {list.map((b, i) => {
        const key = channels.find((c) => c.id === b.channelId)?.key;
        const url = key ? `${app}/${b.link.slug}/${key}` : "";
        const r = results[i];
        return (
          <article key={b.id} className="grid-cols-1 glass-card grid gap-5 rounded-[26px] p-5 sm:p-6 lg:grid-cols-[280px_1fr_260px]">
            <div className="overflow-hidden rounded-[18px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
              {b.posterId
                // eslint-disable-next-line @next/next/no-img-element
                ? <a href={`/api/poster/${b.posterId}?download=1`} title="Download the poster for the ad"><img src={`/api/poster/${b.posterId}`} alt="Poster ad image" className="w-full" /></a>
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={`/api/preview/${b.link.id}`} alt="" className="aspect-[1200/630] w-full object-cover" />}
              <div className="flex items-center justify-between bg-[#f5f5f7] px-3 py-2"><p className="line-clamp-1 text-[12.5px] font-semibold">{b.headline}</p><span className="rounded bg-brand px-2 py-1 text-[10.5px] font-semibold text-white">Send message</span></div>
              <p className="whitespace-pre-wrap px-3 py-2.5 text-[12.5px] text-ink-2">{b.caption}</p>
            </div>
            <div className="min-w-0 space-y-3 text-[13.5px]">
              <p className="text-[18px] font-semibold tracking-[-0.02em]">{b.link.title} <span className="text-[14px] font-normal text-muted">· <Link href={`/admin/users/${b.user.id}`} className="text-brand">{b.user.name}</Link></span></p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[["Paid", naira(b.total)], ["Ad budget", naira(b.adSpend)], ["Days", String(b.days)], ["Paid on", fmt(b.paidAt)]].map(([k, v]) => <div key={k} className="rounded-xl bg-black/[.03] p-2.5"><p className="text-[11.5px] text-muted">{k}</p><p className="font-semibold tabular">{v}</p></div>)}
              </div>
              <p><span className="text-muted">Target:</span> {b.cities || "seller's area"}{b.audience ? ` · ${b.audience}` : ""}</p>
              {url && <div className="flex items-center gap-2 rounded-xl bg-brand-soft p-2.5"><code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-brand-ink">{url}</code><CopyButton text={url} label="Copy ad link" /></div>}
              <p className="text-[12px] text-muted">Use this as the ad&apos;s website / WhatsApp destination. Every chat it brings is tagged AD- and counted for the seller.</p>
              {b.externalId && <p className="text-[12.5px] text-muted">Meta campaign: <span className="font-mono">{b.externalId}</span></p>}
              {b.adminNote && <p className="text-[12.5px] text-danger">{b.adminNote}</p>}
            </div>
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2 text-center">{[["Chats", r.chats], ["Sales", r.sales], ["Revenue", naira(r.revenue, true)]].map(([k, v]) => <div key={k} className="rounded-xl bg-white p-2 shadow-[0_0_0_1px_rgba(0,0,0,.05)]"><p className="text-[16px] font-semibold tabular">{v}</p><p className="text-[11px] text-muted">{k}</p></div>)}</div>
              {b.status === "queued" && <>
                <form action={updateBoost} className="flex gap-2"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="step" value="live" /><input name="externalId" placeholder="Meta campaign ID" className="h-9 min-w-0 flex-1 rounded-full bg-white px-3 text-[12.5px] shadow-[0_0_0_1px_rgba(0,0,0,.08)] outline-none" /><button className="h-9 rounded-full bg-brand px-3 text-[12.5px] font-semibold text-white">Mark live</button></form>
                <form action={updateBoost} className="flex gap-2"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="step" value="reject" /><input name="note" placeholder="Why (sent to seller)" className="h-9 min-w-0 flex-1 rounded-full bg-white px-3 text-[12.5px] shadow-[0_0_0_1px_rgba(0,0,0,.08)] outline-none" /><button className="h-9 rounded-full bg-white px-3 text-[12.5px] text-danger shadow-[0_0_0_1px_rgba(0,0,0,.1)]">Reject + refund</button></form>
                <p className="text-[11px] text-faint">Rejecting emails the seller about a refund. Issue it in Paystack.</p>
              </>}
              {b.status === "live" && (
                <form action={updateBoost} className="space-y-2"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="step" value="complete" />
                  <div className="flex gap-2"><input name="spent" inputMode="decimal" placeholder="Spent ₦" className="h-9 min-w-0 flex-1 rounded-full bg-white px-3 text-[12.5px] shadow-[0_0_0_1px_rgba(0,0,0,.08)] outline-none" /><input name="reach" inputMode="numeric" placeholder="Reach" className="h-9 min-w-0 flex-1 rounded-full bg-white px-3 text-[12.5px] shadow-[0_0_0_1px_rgba(0,0,0,.08)] outline-none" /></div>
                  <button className="h-9 w-full rounded-full bg-ink text-[12.5px] font-semibold text-white">Mark finished</button>
                </form>
              )}
            </div>
          </article>
        );
      })}
      {!list.length && <div className="glass-card rounded-[26px] p-12 text-center text-[14px] text-muted">Nothing here.</div>}
    </div>
  );
}
