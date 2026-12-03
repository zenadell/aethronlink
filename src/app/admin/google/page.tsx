import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { SubmitButton } from "@/components/admin/submit-button";
import { CopyButton } from "@/components/admin/copy-button";
import { markIndexed, toggleFastPaid } from "./actions";
import { tellLiveOnGoogle } from "../alert-actions";
import { googleQuery } from "@/lib/seller-alerts";
import { onGoogle, READY_SELECT } from "@/lib/google-fast";
import { featureOn } from "@/lib/features";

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
  // Every page Google may show, with the search most likely to find it, so the seller can be told.
  const early = await featureOn("googleEveryone").catch(() => false);
  const pages = await db.link.findMany({ where: { status: "active", listing: { not: "rejected" }, user: { suspendedAt: null } }, select: { ...READY_SELECT, id: true, title: true, slug: true, city: true, user: { select: { plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, tier: true } } }, orderBy: { createdAt: "desc" }, take: 200 });
  const listedPages = (await Promise.all(pages.map(async (p) => ((await onGoogle(p.user as never, p, early)) ? p : null)))).filter((p): p is (typeof pages)[number] => !!p);
  const told = await db.setting.findMany({ where: { key: { in: listedPages.map((p) => `google:live:${p.id}`) } } });
  const toldOf = (id: string) => { const t = told.find((x) => x.key === `google:live:${id}`); try { return t ? (JSON.parse(t.value) as { q: string; at: string }) : null; } catch { return null; } };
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
          <p className="mt-0.5 text-[13px] text-muted">Always: sellers you give Pro or Business, and campaign offers. {paidOn ? "Also: paying Pro and Business sellers." : "Paying sellers: off (they're found automatically within 1–2 weeks)."} Trials and Starter only while &ldquo;Google for every complete page&rdquo; is on in Features. It hides itself while 10 requests are waiting.</p>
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
      <section className={card}>
        <p className="text-[15px] font-semibold">On Google now ({listedPages.length})</p>
        <p className="mt-1 text-[13px] text-muted">Pages Google may show. A plain business name often competes with other businesses, so tell each seller the exact words that find them. Tap <b>Check on Google</b> first; when their page shows up, press <b>Tell them</b> (a pop-up and an email, once).</p>
        <ul className="mt-2 divide-y divide-black/[.05]">
          {listedPages.map((p) => {
            const t = toldOf(p.id);
            const q = t?.q ?? googleQuery(p.title, p.city);
            return (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0"><p className="truncate text-[14px] font-medium">{p.title}</p><p className="text-[12.5px] text-muted">knotfy.com/p/{p.slug}{t ? ` · told ${new Date(t.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}: \u201c${t.q}\u201d` : ""}</p></div>
                {!t && (
                  <form action={tellLiveOnGoogle} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={p.id} />
                    <input name="q" defaultValue={q} className="h-9 w-[210px] rounded-full bg-black/[.04] px-3 text-[13px] outline-none" />
                    <a href={`https://www.google.com/search?q=${encodeURIComponent(q)}`} target="_blank" rel="noreferrer" className="flex h-9 items-center rounded-full bg-black/[.05] px-3 text-[12.5px] font-medium">Check on Google ↗</a>
                    <SubmitButton className="h-9 rounded-full bg-ink px-3 text-[12.5px] font-semibold text-white" pendingText="Telling…">Tell them</SubmitButton>
                  </form>
                )}
              </li>
            );
          })}
          {!listedPages.length && <li className="py-5 text-center text-[13px] text-muted">No pages on Google yet.</li>}
        </ul>
      </section>
    </div>
  );
}
