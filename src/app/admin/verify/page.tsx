import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { VerifiedSeal } from "@/components/verified-badge";
import { decideRequest } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verification · Admin" };

type Check = { label: string; ok: boolean; detail: string };
const img = (b: Uint8Array | null) => (b ? `data:image/jpeg;base64,${Buffer.from(b).toString("base64")}` : null);

export default async function VerifyQueue() {
  await requireAdmin();
  const [pending, done, verified] = await Promise.all([
    db.verificationRequest.findMany({ where: { status: "pending" }, orderBy: { createdAt: "asc" }, take: 30 }),
    db.verificationRequest.findMany({ where: { status: { not: "pending" } }, orderBy: { decidedAt: "desc" }, take: 20, select: { id: true, userId: true, legalName: true, status: true, decidedAt: true, reviewNote: true } }),
    db.user.findMany({ where: { verifiedAt: { not: null } }, select: { id: true, name: true, email: true, verifiedAt: true, verifiedHow: true }, orderBy: { verifiedAt: "desc" }, take: 50 }),
  ]);
  const users = await db.user.findMany({ where: { id: { in: pending.map((p) => p.userId) } }, select: { id: true, name: true, email: true, links: { select: { slug: true, title: true }, take: 1 } } });
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-muted">Trust</p>
        <h1 className="mt-1 flex items-center gap-2 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Verification <VerifiedSeal size={30} /></h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Sellers who meet every requirement can send their ID and a selfie. Check that the name and face match the ID, then approve or reject. The pictures are deleted as soon as you decide. To verify someone directly (the team, family helping with ads), open them in Users and press Verify.</p>
      </div>

      <section className="glass-card rounded-[24px] p-5">
        <h2 className="text-[16px] font-semibold">Waiting for you ({pending.length})</h2>
        {pending.length === 0 && <p className="mt-2 text-[13.5px] text-muted">Nothing to check.</p>}
        <ul className="mt-3 space-y-4">
          {pending.map((r) => {
            const u = users.find((x) => x.id === r.userId);
            const checks = (() => { try { return JSON.parse(r.checks) as Check[]; } catch { return []; } })();
            return (
              <li key={r.id} className="rounded-[20px] bg-white p-4 shadow-[0_0_0_1px_rgba(0,0,0,.07)]">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[15px] font-semibold">{r.legalName} <span className="font-normal text-muted">· {r.idType.toUpperCase()} {r.idNumber}</span></p>
                  <p className="text-[12.5px] text-muted">{u ? <Link href={`/admin/users/${u.id}`} className="underline">{u.name} · {u.email}</Link> : r.userId}{u?.links[0] && <> · <a href={`/p/${u.links[0].slug}`} target="_blank" className="underline">page</a></>}</p>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[["ID", img(r.idImage)], ["Selfie", img(r.selfie)], ["Business proof", img(r.proof)]].map(([l, src]) => src && (
                    <figure key={l}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={src} alt={l!} className="aspect-[4/3] w-full rounded-[12px] bg-black/[.04] object-contain" /><figcaption className="mt-1 text-[12px] text-muted">{l}</figcaption></figure>
                  ))}
                </div>
                {checks.length > 0 && <ul className="mt-3 grid gap-1 text-[12.5px] sm:grid-cols-2">{checks.map((c) => <li key={c.label} className={c.ok ? "text-ink-2" : "text-danger"}>{c.ok ? "✓" : "✗"} {c.label}: {c.detail}</li>)}</ul>}
                {r.note && <p className="mt-2 rounded-[12px] bg-black/[.03] px-3 py-2 text-[13px]">{r.note}</p>}
                <form action={decideRequest} className="mt-3 flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <input name="note" placeholder="Note to the seller (shown if rejected)" className="h-10 min-w-[220px] flex-1 rounded-full bg-[#f5f5f2] px-4 text-[13.5px] outline-none" />
                  <button name="approve" value="1" className="h-10 rounded-full bg-brand px-5 text-[13.5px] font-semibold text-white">Approve</button>
                  <button name="approve" value="0" className="h-10 rounded-full bg-white px-5 text-[13.5px] font-semibold text-danger shadow-[0_0_0_1px_rgba(0,0,0,.1)]">Reject</button>
                </form>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="glass-card rounded-[24px] p-5">
        <h2 className="text-[16px] font-semibold">Verified sellers ({verified.length})</h2>
        <ul className="mt-2 divide-y divide-line text-[13.5px]">
          {verified.map((u) => <li key={u.id} className="flex justify-between gap-2 py-2"><Link href={`/admin/users/${u.id}`} className="font-medium">{u.name} <span className="text-muted">· {u.email}</span></Link><span className="text-muted">{u.verifiedHow === "admin" ? "Given by admin" : "Reviewed"} · {u.verifiedAt?.toLocaleDateString("en-GB")}</span></li>)}
          {!verified.length && <li className="py-2 text-muted">None yet.</li>}
        </ul>
        {done.length > 0 && <p className="mt-3 text-[12.5px] text-muted">Recent decisions: {done.map((d) => `${d.legalName} (${d.status})`).join(", ")}</p>}
      </section>
    </div>
  );
}
