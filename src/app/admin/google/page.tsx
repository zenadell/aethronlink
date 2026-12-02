import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { SubmitButton } from "@/components/admin/submit-button";
import { CopyButton } from "@/components/admin/copy-button";
import { markIndexed, toggleFastPaid } from "./actions";

export const dynamic = "force-dynamic";

/**
 * Sellers who asked to be on Google faster. For each: open Search Console with the page filled in,
 * press "Request indexing", then "Done" here (the seller is told to search their name tomorrow).
 */
export default async function AdminGoogle() {
  await requireAdmin();
  const paidOn = (await db.setting.findUnique({ where: { key: "google:fast:paid" } }))?.value === "on";
  const [pending, done] = await Promise.all([
    db.indexRequest.findMany({ where: { status: "pending" }, orderBy: { createdAt: "asc" } }),
    db.indexRequest.findMany({ where: { status: "done" }, orderBy: { doneAt: "desc" }, take: 20 }),
  ]);
  const links = await db.link.findMany({ where: { id: { in: [...pending, ...done].map((r) => r.linkId) } }, select: { id: true, title: true } });
  const name = (id: string) => links.find((l) => l.id === id)?.title ?? "";
  const today = done.filter((r) => r.doneAt && Date.now() - r.doneAt.getTime() < 864e5).length;
  const host = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/^https?:\/\//, "").replace(/\/$/, "");
  // Search Console's own address for the knotfy.com property (the "Inspect any URL" bar is at the top).
  const console = `https://search.google.com/search-console?resource_id=${encodeURIComponent(`sc-domain:${host}`)}`;
  const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]";
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold">Google</h1>
        <p className="text-[13.5px] text-muted">Sellers who tapped &ldquo;Put me on Google&rdquo;. For each one: <b>1.</b> Copy link. <b>2.</b> Open Search Console and paste it into the &ldquo;Inspect any URL&rdquo; bar at the top, then press <b>Request indexing</b>. <b>3.</b> Press <b>Done</b> here: the seller gets a dashboard message and an email telling them to search their business name on Google tomorrow. Works best on a computer; Search Console is clumsy on phones. Google allows about 10 requests a day; {today} done in the last 24 hours.</p>
      </div>
      <form action={toggleFastPaid} className={`${card} flex items-center justify-between gap-4`}>
        <div className="min-w-0">
          <p className="text-[14.5px] font-medium">Who sees &ldquo;Put me on Google&rdquo;</p>
          <p className="mt-0.5 text-[13px] text-muted">Always: sellers you give Pro or Business, and campaign offers. {paidOn ? "Also: paying Pro and Business sellers." : "Paying sellers: off (they're found automatically within 1–2 weeks)."} Never trials or Starter. It hides itself while 10 requests are waiting.</p>
        </div>
        <SubmitButton className={`h-9 shrink-0 rounded-full px-3 text-[12.5px] font-semibold ${paidOn ? "bg-brand text-white" : "bg-black/[.06] text-ink"}`}>{paidOn ? "Paying: on" : "Paying: off"}</SubmitButton>
      </form>
      <section className={card}>
        <p className="text-[15px] font-semibold">Waiting ({pending.length})</p>
        <ul className="mt-2 divide-y divide-black/[.05]">
          {pending.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-medium">{name(r.linkId)}</p>
                <p className="select-all break-all font-mono text-[12.5px] text-muted">{r.url}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <CopyButton text={r.url} className="h-9 rounded-full bg-black/[.05] px-3 text-[12.5px] font-medium" />
                <a href={console} target="_blank" rel="noreferrer" className="flex h-9 items-center rounded-full bg-black/[.05] px-3 text-[12.5px] font-medium">Open Search Console ↗</a>
                <form action={markIndexed}><input type="hidden" name="id" value={r.id} /><SubmitButton className="h-9 rounded-full bg-ink px-3 text-[12.5px] font-semibold text-white" pendingText="Telling them…">Done</SubmitButton></form>
              </div>
            </li>
          ))}
          {!pending.length && <li className="py-5 text-center text-[13px] text-muted">Nothing waiting.</li>}
        </ul>
      </section>
      {done.length > 0 && (
        <section className={card}>
          <p className="text-[15px] font-semibold">Recently sent</p>
          <ul className="mt-2 divide-y divide-black/[.05] text-[13px]">
            {done.map((r) => <li key={r.id} className="flex justify-between gap-2 py-2.5"><span className="truncate">{name(r.linkId)} · <span className="text-muted">{r.url.replace(/^https?:\/\//, "")}</span></span><span className="shrink-0 text-muted">{r.doneAt?.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
