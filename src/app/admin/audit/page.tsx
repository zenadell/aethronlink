import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Audit() {
  const rows = await db.adminAudit.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const admins = await db.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.adminId))] } }, select: { id: true, email: true } });
  return (
    <div className="space-y-5">
      <div><h1 className="text-[34px] font-semibold leading-none tracking-[-0.04em]">Audit log</h1><p className="mt-2 text-[14px] text-muted">Every admin action, newest first.</p></div>
      <div className="glass-card overflow-hidden rounded-[24px]">
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="grid grid-cols-[150px_1fr_auto] gap-4 px-5 py-3 text-[13.5px]">
              <span className="text-muted">{r.createdAt.toLocaleString("en", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
              <span className="min-w-0"><b>{r.action.replace(/_/g, " ")}</b>{r.detail && <span className="text-ink-2"> · {r.detail}</span>}{r.targetId && <> · <Link href={`/admin/users/${r.targetId}`} className="text-brand">target</Link></>}</span>
              <span className="text-[12.5px] text-muted">{admins.find((a) => a.id === r.adminId)?.email ?? "admin"}</span>
            </li>
          ))}
          {!rows.length && <li className="p-10 text-center text-muted">No admin actions yet.</li>}
        </ul>
      </div>
    </div>
  );
}
