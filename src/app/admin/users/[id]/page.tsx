import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { access } from "@/lib/plans";
import { formatPhone } from "@/lib/phone";
import { naira, sourceLabel } from "@/components/admin/viz";
import { StateBadge } from "@/components/admin/state-badge";
import { adjustGiftQuietly, deleteUserForever, sendNextTipNow, endAccess, endGift, extendTrial, grantPro, resendVerifyFor, setPlanTier, setRole, suspendUser, unsuspendUser, viewAsUser } from "../../actions";
import { Avatar } from "@/components/avatar";
import { SubmitButton } from "@/components/admin/submit-button";
import { flagBrokenSocial } from "../../alert-actions";
import { setLiquidGrant, setVerified } from "../../verify/actions";
import { PLATFORMS, readSocials } from "@/lib/socials";

export const dynamic = "force-dynamic";
const fmt = (d: Date | null | undefined) => (d ? d.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }) : "–");
const btn = "h-9 rounded-full px-3.5 text-[13px] font-medium transition";

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex items-start justify-between gap-4 py-2.5 text-[13.5px]"><span className="text-muted">{k}</span><span className="text-right font-medium text-ink">{v}</span></div>;
}

export default async function AdminUser({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await db.user.findUnique({
    where: { id },
    include: {
      links: { orderBy: { createdAt: "asc" }, include: { _count: { select: { handoffs: { where: { isBot: false } }, sales: true } } } },
      payments: { orderBy: { paidAt: "desc" } },
      boosts: { orderBy: { createdAt: "desc" } },
      emailLogs: { orderBy: { sentAt: "desc" }, take: 15 },
      customers: { select: { id: true } },
    },
  });
  if (!u) notFound();
  const { pageProgress, PROGRESS } = await import("@/lib/page-progress");
  const prog = u.links[0] ? await pageProgress(u.links[0].id).catch(() => null) : null;
  const flagged = u.links[0] ? await db.setting.findMany({ where: { key: { startsWith: `socialbad:${u.links[0].id}:` } } }) : [];
  const tipLogs = await db.emailLog.findMany({ where: { userId: u.id, kind: { startsWith: "progress_" } }, orderBy: { sentAt: "desc" }, take: 5 });
  const a = access(u);
  const [gmv, history, sameNumber] = await Promise.all([
    db.sale.aggregate({ where: { link: { userId: id } }, _sum: { amount: true } }),
    db.adminAudit.findMany({ where: { targetId: id }, orderBy: { createdAt: "desc" }, take: 10 }),
    db.trialClaim.findMany({ where: { phone: { in: u.links.map((l) => l.primaryPhone) }, userId: { not: id } } }),
  ]);

  return (
    <div className="space-y-5">
      <Link href="/admin/users" className="text-[13px] text-muted hover:text-ink">← All users</Link>
      <div className="glass-card flex flex-wrap items-center justify-between gap-5 rounded-[26px] p-5 sm:p-6">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Avatar name={u.name} src={u.avatarUrl} size={56} shape="squircle" />
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-[24px] font-semibold tracking-[-0.03em]">{u.businessName || u.name} <StateBadge state={a.state} days={a.daysLeft} />{u.role === "admin" && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">Admin</span>}</h1>
            <p className="text-[13.5px] text-muted">{u.name} · {u.email} {u.emailVerifiedAt ? "· ✓ confirmed" : "· not confirmed"}{u.googleId ? " · Google" : ""}</p>
          </div>
        </div>
        <form action={viewAsUser}><input type="hidden" name="id" value={u.id} /><SubmitButton className={`${btn} bg-ink text-white`}>View as this user →</SubmitButton></form>
      </div>

      {u.suspendedAt && <div className="rounded-2xl bg-danger-soft px-5 py-3 text-[14px] text-danger"><b>Suspended {fmt(u.suspendedAt)}.</b> {u.suspendReason}</div>}
      {sameNumber.length > 0 && <div className="rounded-2xl bg-warn-soft px-5 py-3 text-[14px] text-warn"><b>Trial reuse signal:</b> a WhatsApp number on this account already claimed a trial on another account.</div>}

      <section className="glass-card flex flex-wrap items-center gap-3 rounded-[24px] p-4">
        <p className="mr-auto text-[14px]"><b>Verified badge:</b> {u.verifiedAt ? `yes, ${u.verifiedHow === "admin" ? "given by admin" : "after review"} on ${fmt(u.verifiedAt)}` : "no"} · <b>Liquid light:</b> {u.liquidGrant ? "given" : "with Pro/Business only"}</p>
        <form action={setVerified}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="on" value={u.verifiedAt ? "0" : "1"} /><SubmitButton className={`${btn} ${u.verifiedAt ? "bg-white text-danger shadow-[0_0_0_1px_rgba(0,0,0,.1)]" : "bg-brand text-white"}`}>{u.verifiedAt ? "Remove badge" : "Verify now"}</SubmitButton></form>
        <form action={setLiquidGrant}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="on" value={u.liquidGrant ? "0" : "1"} /><SubmitButton className={`${btn} bg-white shadow-[0_0_0_1px_rgba(0,0,0,.1)]`}>{u.liquidGrant ? "Take back liquid light" : "Give liquid light"}</SubmitButton></form>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="glass-card rounded-[24px] p-5">
          <h2 className="text-[15px] font-semibold">Plan</h2>
          <div className="mt-2 divide-y divide-line">
            <Row k="Status" v={<StateBadge state={a.state} days={a.daysLeft} />} />
            <Row k="Access until" v={fmt(a.endsAt)} />
            <Row k="Trial ends" v={fmt(u.trialEndsAt)} />
            <Row k="Paid until" v={u.plan === "seller" ? `${fmt(u.planExpiresAt)}${u.autoRenew ? " · auto-renew" : ""}` : "–"} />
            <Row k="Paid level" v={u.plan === "seller" ? (u.tier === "business" ? "Business" : u.tier === "starter" ? "Starter" : "Pro") : "–"} />
            <Row k="Given plan" v={u.giftEndsAt && u.giftEndsAt.getTime() > Date.now() ? `${u.giftTier === "business" ? "Business" : "Pro"} until ${u.giftEndsAt.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" })}` : "–"} />
            <Row k="Paid us in total" v={naira(u.payments.reduce((s, p) => s + p.amount, 0) + u.boosts.filter((b) => b.paidAt).reduce((s, b) => s + b.total, 0))} />
          </div>
          <div className="mt-4 space-y-2">
            {u.giftEndsAt && u.giftEndsAt.getTime() > Date.now() && (
              <form action={endGift}><input type="hidden" name="id" value={u.id} /><SubmitButton className={`${btn} w-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,.1)]`}>End the given {u.giftTier === "business" ? "Business" : "Pro"} now (back to how they were)</SubmitButton></form>
            )}
            {u.giftEndsAt && u.giftEndsAt.getTime() > Date.now() && (
              <form action={adjustGiftQuietly} className="flex flex-wrap items-center gap-2 rounded-[16px] bg-black/[.03] p-2"><input type="hidden" name="id" value={u.id} />
                <span className="w-full px-1 text-[11.5px] font-medium text-muted">Change quietly (no email, no pop-up)</span>
                <select name="tier" aria-label="Plan" defaultValue={u.giftTier === "business" ? "business" : "pro"} className="h-9 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.08)]"><option value="pro">Pro</option><option value="business">Business</option></select>
                <input type="date" name="until" aria-label="Until" required defaultValue={u.giftEndsAt.toISOString().slice(0, 10)} className="h-9 flex-1 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.08)]" />
                <SubmitButton className={`${btn} bg-white shadow-[0_0_0_1px_rgba(0,0,0,.1)]`} pendingText="Saving…">Save</SubmitButton>
              </form>
            )}
            <form action={grantPro} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={u.id} />
              <select name="tier" aria-label="Plan to give" className="h-9 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.08)]"><option value="pro">Pro</option><option value="business">Business</option></select>
              <select name="length" aria-label="For how long" defaultValue="7d" className="h-9 flex-1 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.08)]"><option value="6h">6 hours</option><option value="1d">1 day</option><option value="3d">3 days</option><option value="7d">7 days</option><option value="14d">14 days</option><option value="30d">30 days</option><option value="90d">3 months</option></select>
              <SubmitButton className={`${btn} bg-brand text-white`} pendingText="Giving…">Let them try</SubmitButton>
            </form>
            <p className="px-1 text-[11.5px] text-muted">A given plan sits on top of what they pay for and ends by itself, so they go back exactly to how they were. They get an email and a notice.</p>
            {u.plan === "seller" && (
              <form action={setPlanTier} className="flex gap-2"><input type="hidden" name="id" value={u.id} />
                <select name="tier" aria-label="Paid level" defaultValue={u.tier ?? "pro"} className="h-9 flex-1 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.08)]"><option value="starter">Starter</option><option value="pro">Pro</option><option value="business">Business</option></select>
                <SubmitButton className={`${btn} bg-white shadow-[0_0_0_1px_rgba(0,0,0,.1)]`}>Change paid level</SubmitButton>
              </form>
            )}
            <form action={extendTrial} className="flex gap-2"><input type="hidden" name="id" value={u.id} /><select name="days" className="h-9 flex-1 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.08)]"><option value="3">3 days</option><option value="7">7 days</option><option value="14">14 days</option></select><SubmitButton className={`${btn} bg-white shadow-[0_0_0_1px_rgba(0,0,0,.1)]`}>Extend trial</SubmitButton></form>
            <form action={endAccess}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="paid" value="1" /><SubmitButton className={`${btn} w-full bg-white text-danger shadow-[0_0_0_1px_rgba(0,0,0,.1)]`}>End access now (pause links)</SubmitButton></form>
          </div>
        </section>

        <section className="glass-card rounded-[24px] p-5">
          <h2 className="text-[15px] font-semibold">Where they came from</h2>
          <div className="mt-2 divide-y divide-line">
            <Row k="Source" v={sourceLabel(u.signupSource)} />
            <Row k="Referrer" v={u.signupReferrer ?? "–"} />
            <Row k="Campaign" v={u.signupCampaign ?? "–"} />
            <Row k="Location" v={[u.signupCity, u.signupRegion, u.signupCountry].filter(Boolean).join(", ") || "–"} />
            <Row k="Device" v={u.signupDevice ?? "–"} />
            <Row k="Joined" v={fmt(u.createdAt)} />
            <Row k="Last seen" v={fmt(u.lastSeenAt)} />
          </div>
        </section>

        <section className="glass-card rounded-[24px] p-5">
          <h2 className="text-[15px] font-semibold">Account</h2>
          <div className="mt-2 divide-y divide-line">
            <Row k="Sales they logged" v={naira(gmv._sum.amount ?? 0)} />
            <Row k="Customers in book" v={u.customers.length} />
            <Row k="Email tips" v={u.emailTips ? "On" : "Unsubscribed"} />
          </div>
          <div className="mt-4 space-y-2">
            <Link href={`/admin/emails?to=${encodeURIComponent(u.email)}#write`} className={`${btn} flex w-full items-center justify-center bg-ink text-white`}>Email {u.name.split(" ")[0] || "this seller"}</Link>
            {!u.emailVerifiedAt && <form action={resendVerifyFor}><input type="hidden" name="id" value={u.id} /><SubmitButton className={`${btn} w-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,.1)]`}>Resend confirmation email</SubmitButton></form>}
            <form action={setRole}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="role" value={u.role === "admin" ? "user" : "admin"} /><SubmitButton className={`${btn} w-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,.1)]`}>{u.role === "admin" ? "Remove admin" : "Make admin"}</SubmitButton></form>
            {u.suspendedAt
              ? <form action={unsuspendUser}><input type="hidden" name="id" value={u.id} /><SubmitButton className={`${btn} w-full bg-brand text-white`}>Lift suspension</SubmitButton></form>
              : <form action={suspendUser} className="flex gap-2"><input type="hidden" name="id" value={u.id} /><input name="reason" placeholder="Reason" className="h-9 min-w-0 flex-1 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.08)] outline-none" /><SubmitButton className={`${btn} bg-danger text-white`}>Suspend</SubmitButton></form>}
          </div>
        </section>
      </div>

      <section className="glass-card overflow-hidden rounded-[24px]">
        <h2 className="px-5 pt-5 text-[15px] font-semibold">Links</h2>
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {u.links.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-[13.5px]">
              <div><p className="font-medium">{l.title} <span className="font-mono text-[12px] text-muted">/{l.slug}</span></p><p className="text-[12px] text-muted">{formatPhone(l.primaryPhone)}{l.city ? ` · ${l.city}` : ""} · listing: {l.listing}{l.status !== "active" ? " · paused by seller" : ""}</p></div>
              <div className="flex gap-5 text-right"><span><b className="tabular">{l._count.handoffs}</b> <span className="text-muted">chats</span></span><span><b className="tabular">{l._count.sales}</b> <span className="text-muted">sales</span></span><a href={`/p/${l.slug}`} target="_blank" className="text-brand">Page ↗</a></div>
            </li>
          ))}
          {!u.links.length && <li className="px-5 py-6 text-[13px] text-muted">No links yet.</li>}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="glass-card rounded-[24px] p-5">
          <h2 className="text-[15px] font-semibold">Payments & boosts</h2>
          <ul className="mt-2 divide-y divide-line text-[13.5px]">
            {u.payments.map((p) => <li key={p.id} className="flex justify-between py-2.5"><span>Pro · {p.interval}{p.recurring ? " · auto" : ""} <span className="text-muted">· {fmt(p.paidAt)}</span></span><b className="tabular">{naira(p.amount)}</b></li>)}
            {u.boosts.filter((b) => b.paidAt).map((b) => <li key={b.id} className="flex justify-between py-2.5"><span>Boost · {b.days}d · {b.status} <span className="text-muted">· {fmt(b.paidAt)}</span></span><b className="tabular">{naira(b.total)}</b></li>)}
            {!u.payments.length && !u.boosts.some((b) => b.paidAt) && <li className="py-4 text-muted">No payments yet.</li>}
          </ul>
        </section>
        <section className="glass-card rounded-[24px] p-5">
          <h2 className="text-[15px] font-semibold">Recent emails & admin history</h2>
          <ul className="mt-2 divide-y divide-line text-[13px]">
            {history.map((h) => <li key={h.id} className="flex justify-between py-2"><span className="font-medium">Admin: {h.action.replace(/_/g, " ")} {h.detail && <span className="font-normal text-muted">· {h.detail}</span>}</span><span className="text-muted">{fmt(h.createdAt)}</span></li>)}
            {u.emailLogs.map((e) => <li key={e.id} className="flex justify-between py-2"><span>Email: {e.kind.replace(/_/g, " ")}</span><span className="text-muted">{fmt(e.sentAt)}</span></li>)}
          </ul>
        </section>
      </div>

      {prog && (
        <section className="glass-card rounded-[24px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold">Page progress · {prog.done} of {prog.total}</h2>
              <p className="mt-0.5 text-[13px] text-muted">{prog.next ? <>Next step: <b className="text-ink">{PROGRESS[prog.next].title(prog.business)}</b>. Still missing: {prog.missing.join(", ")}.</> : "Complete. No more tips will be sent."}</p>
              {tipLogs.length > 0 && <p className="mt-1 text-[12px] text-muted">Tips sent: {tipLogs.map((l) => `${l.kind.replace("progress_", "")} (${l.sentAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })})`).join(" · ")}</p>}
            </div>
            {prog.next && <form action={sendNextTipNow}><input type="hidden" name="id" value={u.id} /><SubmitButton className={`${btn} bg-ink text-white`} pendingText="Sending…">Send next tip now</SubmitButton></form>}
          </div>
        </section>
      )}

      {u.links[0] && (() => {
        const l = u.links[0];
        const socials = readSocials(l.socials, { instagram: l.instagram ?? undefined, tiktok: l.tiktok ?? undefined });
        return (
          <section className="glass-card rounded-[24px] p-5">
            <h2 className="text-[15px] font-semibold">Social links on their page</h2>
            <p className="mt-0.5 text-[13px] text-muted">Open each one. If it shows &ldquo;page isn&apos;t available&rdquo; (or isn&apos;t theirs), press <b>Tell them it&apos;s broken</b>: they get a pop-up and an email naming the link, with a button to fix it. Instagram and TikTok can&apos;t be checked automatically; YouTube, Telegram and websites are checked every day.</p>
            <ul className="mt-2 divide-y divide-black/[.05]">
              {socials.map((s) => (
                <li key={`${s.p}:${s.h}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="text-[14px]"><b>{PLATFORMS[s.p].name}</b> <span className="text-muted">{PLATFORMS[s.p].show(s.h)}</span></span>
                  <div className="flex gap-2">
                    <a href={PLATFORMS[s.p].url(s.h)} target="_blank" rel="noreferrer" className={`${btn} flex items-center bg-black/[.05]`}>Open ↗</a>
                    {(() => { const f = flagged.find((x) => x.key === `socialbad:${l.id}:${s.p}:${s.h.toLowerCase()}`); return f
                      ? <span className="flex h-9 items-center rounded-full bg-[#fff4d6] px-3 text-[12.5px] font-medium text-[#8a5a00]">Told {new Date(f.value).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                      : <form action={flagBrokenSocial}><input type="hidden" name="linkId" value={l.id} /><input type="hidden" name="userId" value={u.id} /><input type="hidden" name="p" value={s.p} /><input type="hidden" name="h" value={s.h} />
                          <SubmitButton className={`${btn} bg-ink text-white`} pendingText="Telling…">Tell them it&apos;s broken</SubmitButton></form>; })()}
                  </div>
                </li>
              ))}
              {!socials.length && <li className="py-3 text-[13px] text-muted">No social links yet.</li>}
            </ul>
          </section>
        );
      })()}

      {u.role !== "admin" && (
        <details className="rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(220,38,38,.25)]">
          <summary className="cursor-pointer text-[14.5px] font-semibold text-danger">Danger zone: delete this account permanently</summary>
          <form action={deleteUserForever} className="mt-3 space-y-3">
            <input type="hidden" name="id" value={u.id} />
            <p className="text-[13px] leading-relaxed text-muted">Removes the account and everything in it: pages, photos, chats, sales, customers, posters, payments history in Knotfy (Paystack keeps its own), notices and referrals. Their page link and WhatsApp number become free again. <b className="text-ink">This can&apos;t be undone.</b></p>
            <label className="block text-[12.5px] text-muted">Type <b className="select-all text-ink">{u.email}</b> to confirm
              <input name="confirm" autoComplete="off" required placeholder={u.email} className="mt-1 h-10 w-full rounded-[12px] bg-black/[.04] px-3 text-[14px] outline-none focus:bg-black/[.06]" />
            </label>
            <label className="flex items-center gap-2 text-[13px] text-ink"><input type="checkbox" name="waitlist" value="1" className="accent-[var(--danger,#dc2626)]" />Also remove this email from the waiting list</label>
            <SubmitButton className="h-10 w-full rounded-full bg-danger text-[14px] font-semibold text-white" pendingText="Deleting…">Delete account forever</SubmitButton>
          </form>
        </details>
      )}
    </div>
  );
}
