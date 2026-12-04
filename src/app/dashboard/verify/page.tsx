import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { gate } from "@/lib/features";
import { eligibility } from "@/lib/verify";
import { LiquidLight } from "@/components/liquid-light";
import { VerifiedSeal } from "@/components/verified-badge";
import { ApplyForm } from "./form";

export const metadata = { title: "Get verified · Knotfy" };

export default async function VerifyPage() {
  await gate("verification");
  const user = await requireUser();
  const [el, last] = await Promise.all([
    eligibility(user.id),
    db.verificationRequest.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { status: true, reviewNote: true, createdAt: true } }),
  ]);
  const done = el.checks.filter((c) => c.ok).length;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <section className="relative overflow-hidden rounded-[28px] p-6 text-white shadow-[0_24px_60px_-28px_rgba(0,0,0,.6)]">
        <LiquidLight />
        <div className="relative flex items-center gap-4">
          <div className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-white/[.07] shadow-[inset_0_0_0_1px_rgba(255,255,255,.12),0_0_36px_rgba(46,227,138,.35)]"><VerifiedSeal size={48} /></div>
          <div>
            <p className="text-[11.5px] font-semibold uppercase tracking-[.2em] text-[#7cf0b4]">Verified by Knotfy</p>
            <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.02em]">{user.verifiedAt ? "You're verified" : "Earn the verified badge"}</h1>
            <p className="mt-1 text-[14px] leading-relaxed text-white/70">{user.verifiedAt ? "Your seal shows beside your name. Buyers can tap it to see what Knotfy checked." : "A seal beside your name that tells every buyer: this seller is real, steady and trusted."}</p>
          </div>
        </div>
      </section>

      {!user.verifiedAt && (
        <>
          <section className="rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
            <div className="flex items-baseline justify-between"><p className="text-[16px] font-semibold">What it takes</p><span className="text-[13px] text-muted">{done} of {el.checks.length}</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[.05]"><div className="h-full rounded-full bg-[#0a9f5c] transition-all" style={{ width: `${(done / Math.max(1, el.checks.length)) * 100}%` }} /></div>
            <ul className="mt-4 space-y-3">
              {el.checks.map((c) => (
                <li key={c.key} className="flex items-start gap-3">
                  <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${c.ok ? "bg-[#e3f8ec] text-[#0a8f52]" : "bg-black/[.05] text-muted"}`}>{c.ok ? "✓" : ""}</span>
                  <div><p className="text-[14.5px] font-medium">{c.label}</p><p className="text-[13px] text-muted">{c.detail}</p></div>
                </li>
              ))}
            </ul>
          </section>

          {last?.status === "pending" ? (
            <p className="rounded-[20px] bg-[#e3f8ec] p-4 text-[14px] text-[#0a6b3f]">We&apos;re checking your request (sent {last.createdAt.toLocaleDateString("en-GB")}). It usually takes up to 2 working days.</p>
          ) : (
            <>
              {last?.status === "rejected" && <p className="rounded-[20px] bg-[#fff1f0] p-4 text-[14px] text-[#b42318]">Your last request wasn&apos;t approved{last.reviewNote ? `: ${last.reviewNote}` : "."} You can send a new one.</p>}
              {el.ok ? <ApplyForm /> : <p className="rounded-[20px] bg-black/[.035] p-4 text-[14px] text-muted">Once every step above is ticked, you can send your ID here. Keep selling, logging your sales and asking happy buyers for a review.</p>}
            </>
          )}
        </>
      )}
    </div>
  );
}
