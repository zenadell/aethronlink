import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { featureOn } from "@/lib/features";
import { money, releaseHeld } from "@/lib/referrals";
import { setReferralFeature, settlePayout, voidReward } from "./actions";

export const dynamic = "force-dynamic";
const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:p-6";
const when = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function Switch({ feature, on, title, body }: { feature: string; on: boolean; title: string; body: string }) {
  return (
    <form action={setReferralFeature} className="flex items-center justify-between gap-4 py-3.5">
      <input type="hidden" name="feature" value={feature} /><input type="hidden" name="on" value={on ? "0" : "1"} />
      <div className="min-w-0"><p className="text-[14.5px] font-medium">{title} <span className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${on ? "bg-brand-soft text-brand" : "bg-black/[.06] text-muted"}`}>{on ? "Live" : "Off"}</span></p><p className="mt-0.5 text-[13px] text-muted">{body}</p></div>
      <button aria-label={`${on ? "Turn off" : "Turn on"} ${title}`} className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-black/15"}`}><span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} /></button>
    </form>
  );
}

export default async function AdminReferrals() {
  await requireAdmin();
  await releaseHeld();
  const [refOn, shopOn, asks, rewards, signups] = await Promise.all([
    featureOn("referrals"), featureOn("shop"),
    db.referralPayout.findMany({ where: { status: "requested" }, orderBy: { createdAt: "asc" } }),
    db.referralReward.findMany({ orderBy: { createdAt: "desc" }, take: 60 }),
    db.user.count({ where: { referredById: { not: null } } }),
  ]);
  const ids = [...new Set([...asks.map((a) => a.userId), ...rewards.flatMap((r) => [r.referrerId, r.referredId])])];
  const users = new Map((await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } })).map((u) => [u.id, u]));
  const owed = new Map<string, number>();
  for (const r of rewards) if (r.status === "pending" || r.status === "available" || r.status === "requested") owed.set(r.currency, (owed.get(r.currency) ?? 0) + r.amount);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div><h1 className="text-[28px] font-semibold">Referrals</h1><p className="text-[13.5px] text-muted">{signups} sign-ups came from referral links · {rewards.filter((r) => r.status !== "void").length} became paying · you owe {owed.size ? [...owed].map(([c, n]) => money(n, c)).join(" + ") : "nothing"}</p></div>

      <section className={`${card} divide-y divide-black/[.05] py-1`}>
        <Switch feature="referrals" on={refOn} title="Refer & earn" body="Sellers get a link and earn ₦500 / ₦600 / ₦1,100 (Starter / Pro / Business) when someone they invited pays; other currencies get the same share. Off: the page and menu item disappear; links already shared still count." />
        <Switch feature="shop" on={shopOn} title="Shop button (version 2)" body="Sellers can add their online store (Shoppwith, Selar, Shopify…) and buyers get a “Visit my store” button on the profile. You can test it while it's off." />
      </section>

      <section className={card}>
        <h2 className="text-[16px] font-semibold">Payouts to send ({asks.length})</h2>
        {asks.length === 0 ? <p className="mt-1 text-[13.5px] text-muted">Nobody is waiting.</p> : (
          <ul className="mt-3 space-y-3">
            {asks.map((a) => {
              let d: Record<string, string> = {}; try { d = JSON.parse(a.details); } catch {}
              const u = users.get(a.userId);
              return (
                <li key={a.id} className="rounded-2xl bg-[#f6f6f3] p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-[17px] font-semibold">{money(a.amount, a.currency)}</p><p className="text-[12.5px] text-muted">{u?.name} · {u?.email} · asked {when(a.createdAt)}</p></div>
                  <p className="mt-1.5 text-[13.5px]">{d.bank} · <span className="font-mono">{d.account}</span> · {d.name}{d.note ? ` · ${d.note}` : ""}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <form action={settlePayout}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="paid" value="1" /><button className="h-9 rounded-full bg-ink px-4 text-[13px] font-semibold text-white">I&apos;ve sent it · mark paid</button></form>
                    <form action={settlePayout} className="flex gap-2"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="paid" value="0" /><input name="note" placeholder="Why (optional)" className="h-9 rounded-full bg-white px-3 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.08)]" /><button className="h-9 rounded-full px-3 text-[13px] text-danger">Decline</button></form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className="text-[16px] font-semibold">Latest rewards</h2>
        {rewards.length === 0 ? <p className="mt-1 text-[13.5px] text-muted">None yet.</p> : (
          <ul className="mt-2 divide-y divide-black/[.05]">
            {rewards.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]">
                <span><b className="font-medium">{users.get(r.referrerId)?.name ?? "?"}</b> <span className="text-muted">invited</span> {users.get(r.referredId)?.name ?? "?"} <span className="text-muted">· {when(r.createdAt)}</span></span>
                <span className="flex items-center gap-3"><span className="font-medium">{money(r.amount, r.currency)}</span><span className="text-muted">{r.status}</span>
                  {(r.status === "pending" || r.status === "available") && <form action={voidReward}><input type="hidden" name="id" value={r.id} /><button className="text-[12.5px] text-danger">Cancel</button></form>}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
