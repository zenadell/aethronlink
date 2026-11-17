import Link from "next/link";
import { db } from "@/lib/db";
import { categoryName } from "@/lib/categories";
import { resolveReport, reviewListing } from "../actions";

export const dynamic = "force-dynamic";
const fmt = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short" });

/** Signals worth a human look. Rules only, no automatic punishment. */
async function suspicious() {
  const out: { id: string; name: string; why: string }[] = [];
  const claims = await db.trialClaim.findMany();
  const byPhone = new Map(claims.map((c) => [c.phone, c.userId]));
  const reuse = await db.link.findMany({ where: { primaryPhone: { in: [...byPhone.keys()] } }, select: { primaryPhone: true, user: { select: { id: true, name: true } } } });
  for (const l of reuse) if (byPhone.get(l.primaryPhone) !== l.user.id) out.push({ id: l.user.id, name: l.user.name, why: "Uses a WhatsApp number that already had a trial on another account" });
  const reported = await db.report.groupBy({ by: ["linkId"], _count: true, having: { linkId: { _count: { gte: 2 } } } });
  if (reported.length) {
    const links = await db.link.findMany({ where: { id: { in: reported.map((r) => r.linkId) } }, select: { id: true, user: { select: { id: true, name: true } } } });
    for (const l of links) out.push({ id: l.user.id, name: l.user.name, why: `${reported.find((r) => r.linkId === l.id)?._count} buyer reports` });
  }
  const recent = await db.user.groupBy({ by: ["signupCity", "signupDevice"], where: { createdAt: { gte: new Date(Date.now() - 864e5) }, signupCity: { not: null } }, _count: true, having: { signupCity: { _count: { gte: 5 } } } });
  for (const r of recent) out.push({ id: "", name: `${r._count} signups`, why: `from ${r.signupCity} on ${r.signupDevice} in the last 24h (possible trial farming)` });
  return out;
}

export default async function Moderation() {
  const [pending, reports, flags] = await Promise.all([
    db.link.findMany({ where: { listing: "pending" }, orderBy: { updatedAt: "asc" }, include: { user: { select: { id: true, name: true, email: true } } } }),
    db.report.findMany({ where: { status: "open" }, orderBy: { createdAt: "desc" }, include: { link: { select: { slug: true, title: true, user: { select: { id: true } } } } } }),
    suspicious(),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-[34px] font-semibold leading-none tracking-[-0.04em]">Moderation</h1>

      <section className="glass-card overflow-hidden rounded-[26px]">
        <div className="flex items-baseline justify-between px-5 pt-5 sm:px-6"><h2 className="text-[17px] font-semibold">Explore listings to review</h2><span className="text-[13px] text-muted">{pending.length} waiting</span></div>
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {pending.map((l) => (
            <li key={l.id} className="grid grid-cols-1 gap-4 px-5 py-4 sm:px-6 lg:grid-cols-[220px_1fr_auto]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/preview/${l.id}`} alt="" className="aspect-[1200/630] w-full rounded-xl object-cover shadow-[0_0_0_1px_rgba(0,0,0,.06)]" />
              <div className="min-w-0 text-[13.5px]">
                <p className="text-[15px] font-semibold">{l.title} <span className="font-normal text-muted">· {categoryName(l.category)} · {l.city}</span></p>
                <p className="mt-1 line-clamp-2 text-ink-2">{l.bio || <i className="text-muted">No bio</i>}</p>
                <p className="mt-1 text-[12.5px] text-muted">Delivery: {l.deliveryAreas || "–"} · Payment: {l.paymentMethods || "–"} · Refunds: {l.refundPolicy ? "yes" : "–"}</p>
                <p className="mt-1 text-[12.5px]"><Link href={`/admin/users/${l.user.id}`} className="text-brand">{l.user.name}</Link> · <a href={`/p/${l.slug}`} target="_blank" className="text-brand">Open trust page ↗</a></p>
              </div>
              <div className="flex flex-col gap-2 lg:w-60">
                <form action={reviewListing}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="decision" value="approve" /><button className="h-9 w-full rounded-full bg-brand text-[13px] font-semibold text-white">Approve</button></form>
                <form action={reviewListing} className="flex gap-2"><input type="hidden" name="id" value={l.id} /><input type="hidden" name="decision" value="reject" /><input name="note" placeholder="Reason for the seller" className="h-9 min-w-0 flex-1 rounded-full bg-white px-3 text-[12.5px] shadow-[0_0_0_1px_rgba(0,0,0,.08)] outline-none" /><button className="h-9 rounded-full bg-white px-3 text-[12.5px] font-medium text-danger shadow-[0_0_0_1px_rgba(0,0,0,.1)]">Reject</button></form>
              </div>
            </li>
          ))}
          {!pending.length && <li className="px-6 py-8 text-center text-[13.5px] text-muted">Nothing to review. 🎉</li>}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="glass-card overflow-hidden rounded-[26px]">
          <h2 className="px-5 pt-5 text-[17px] font-semibold sm:px-6">Buyer reports</h2>
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {reports.map((r) => (
              <li key={r.id} className="px-5 py-3.5 text-[13.5px] sm:px-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="font-medium">{r.reason} · <Link href={`/admin/users/${r.link.user.id}`} className="text-brand">{r.link.title}</Link></p>{r.details && <p className="mt-0.5 text-ink-2">{r.details}</p>}<p className="text-[12px] text-muted">{fmt(r.createdAt)}{r.contact ? ` · contact: ${r.contact}` : ""}</p></div>
                  <form action={resolveReport}><input type="hidden" name="id" value={r.id} /><button className="h-8 rounded-full bg-white px-3 text-[12.5px] shadow-[0_0_0_1px_rgba(0,0,0,.1)]">Mark reviewed</button></form>
                </div>
              </li>
            ))}
            {!reports.length && <li className="px-6 py-8 text-center text-[13.5px] text-muted">No open reports.</li>}
          </ul>
        </section>
        <section className="glass-card overflow-hidden rounded-[26px]">
          <h2 className="px-5 pt-5 text-[17px] font-semibold sm:px-6">Worth a look</h2>
          <p className="px-5 text-[12.5px] text-muted sm:px-6">Automatic signals. Nothing happens to these accounts unless you act.</p>
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {flags.map((f, i) => <li key={i} className="px-5 py-3 text-[13.5px] sm:px-6">{f.id ? <Link href={`/admin/users/${f.id}`} className="font-medium text-brand">{f.name}</Link> : <b>{f.name}</b>} <span className="text-ink-2">{f.why}</span></li>)}
            {!flags.length && <li className="px-6 py-8 text-center text-[13.5px] text-muted">No signals right now.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
