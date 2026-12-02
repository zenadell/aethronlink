import Link from "next/link";
import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { SubmitButton } from "@/components/admin/submit-button";
import { FEATURE_DAYS, FALLBACK_SLUG } from "@/lib/featured";
import { approveFeatured, endFeatured, rejectFeatured } from "./actions";

export const dynamic = "force-dynamic";

/** Sellers who asked to be featured on the knotfy.com home page (Pro and Business, complete pages only). */
export default async function AdminFeatured() {
  await requireAdmin();
  const [pending, live, past] = await Promise.all([
    db.featuredRequest.findMany({ where: { status: "pending" }, orderBy: { createdAt: "asc" } }),
    db.featuredRequest.findMany({ where: { status: "live", endsAt: { gt: new Date() } }, orderBy: { endsAt: "asc" } }),
    db.featuredRequest.findMany({ where: { status: { in: ["ended", "rejected"] } }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const all = [...pending, ...live, ...past];
  const [links, users] = await Promise.all([
    db.link.findMany({ where: { id: { in: all.map((r) => r.linkId) } }, select: { id: true, title: true, slug: true } }),
    db.user.findMany({ where: { id: { in: all.map((r) => r.userId) } }, select: { id: true, email: true } }),
  ]);
  const L = (id: string) => links.find((l) => l.id === id);
  const U = (id: string) => users.find((u) => u.id === id);
  const d = (x?: Date | null) => x?.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) ?? "";
  const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]";
  const btn = "h-9 rounded-full px-3 text-[12.5px] font-semibold";
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold">Featured</h1>
        <p className="text-[13.5px] text-muted">Pro and Business sellers with a complete page can ask to be featured from Promote. Approve to put them at the top of knotfy.com for {FEATURE_DAYS} days (up to 3 at a time, newest first); they get a dashboard message and an email. When nobody is live, the home page shows knotfy.com/{FALLBACK_SLUG}.</p>
      </div>
      <section className={card}>
        <p className="text-[15px] font-semibold">Live now ({live.length})</p>
        <ul className="mt-2 divide-y divide-black/[.05]">
          {live.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0"><p className="truncate text-[14px] font-medium">{L(r.linkId)?.title}</p><p className="text-[12.5px] text-muted">Until {d(r.endsAt)} · {U(r.userId)?.email}</p></div>
              <div className="flex gap-2">
                <Link href={`/p/${L(r.linkId)?.slug}`} target="_blank" className={`${btn} flex items-center bg-black/[.05] font-medium`}>View page ↗</Link>
                <form action={endFeatured}><input type="hidden" name="id" value={r.id} /><SubmitButton className={`${btn} bg-black/[.06] text-ink`} pendingText="Ending…">End now</SubmitButton></form>
              </div>
            </li>
          ))}
          {!live.length && <li className="py-5 text-center text-[13px] text-muted">Nobody is featured. The home page shows knotfy.com/{FALLBACK_SLUG}.</li>}
        </ul>
      </section>
      <section className={card}>
        <p className="text-[15px] font-semibold">Waiting ({pending.length})</p>
        <ul className="mt-2 divide-y divide-black/[.05]">
          {pending.map((r) => (
            <li key={r.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><p className="truncate text-[14px] font-medium">{L(r.linkId)?.title}</p><p className="text-[12.5px] text-muted">{U(r.userId)?.email} · asked {d(r.createdAt)}</p></div>
                <div className="flex gap-2">
                  <Link href={`/p/${L(r.linkId)?.slug}`} target="_blank" className={`${btn} flex items-center bg-black/[.05] font-medium`}>View page ↗</Link>
                  <form action={approveFeatured}><input type="hidden" name="id" value={r.id} /><SubmitButton className={`${btn} bg-ink text-white`} pendingText="Featuring…">Feature for {FEATURE_DAYS} days</SubmitButton></form>
                </div>
              </div>
              <form action={rejectFeatured} className="flex gap-2">
                <input type="hidden" name="id" value={r.id} />
                <input name="reason" placeholder="Why not (they'll see this), optional" className="h-9 min-w-0 flex-1 rounded-full bg-black/[.04] px-3 text-[13px] outline-none" />
                <SubmitButton className={`${btn} bg-black/[.06] text-ink`} pendingText="Saving…">Not now</SubmitButton>
              </form>
            </li>
          ))}
          {!pending.length && <li className="py-5 text-center text-[13px] text-muted">Nothing waiting.</li>}
        </ul>
      </section>
      {past.length > 0 && (
        <section className={card}>
          <p className="text-[15px] font-semibold">History</p>
          <ul className="mt-2 divide-y divide-black/[.05] text-[13px]">
            {past.map((r) => <li key={r.id} className="flex justify-between gap-2 py-2.5"><span className="truncate">{L(r.linkId)?.title}</span><span className="shrink-0 text-muted">{r.status === "rejected" ? "Not featured" : `Ended ${d(r.endsAt)}`}</span></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
