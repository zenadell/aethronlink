import { db } from "@/lib/db";
import { segmentCounts } from "../actions";
import { Composer } from "@/components/admin/composer";

export const dynamic = "force-dynamic";

export default async function Emails() {
  const [counts, kinds] = await Promise.all([
    segmentCounts(),
    db.emailLog.groupBy({ by: ["kind"], where: { sentAt: { gte: new Date(Date.now() - 30 * 864e5) } }, _count: true }),
  ]);
  const unsub = await db.user.count({ where: { emailTips: false } });
  return (
    <div className="space-y-5">
      <div><h1 className="text-[34px] font-semibold leading-none tracking-[-0.04em]">Emails</h1><p className="mt-2 text-[14px] text-muted">Announcements go out as optional emails: they include an unsubscribe link and skip people who opted out ({unsub}).</p></div>
      <div className="flex flex-wrap gap-2">
        {kinds.sort((a, b) => b._count - a._count).map((k) => <span key={k.kind} className="rounded-full bg-white px-3 py-1.5 text-[12.5px] text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">{k.kind.replace(/_/g, " ")} <b className="tabular text-ink">{k._count}</b></span>)}
        {!kinds.length && <span className="text-[13px] text-muted">No emails sent in the last 30 days.</span>}
      </div>
      <Composer counts={counts} />
    </div>
  );
}
