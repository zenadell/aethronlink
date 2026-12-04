import { requireUser } from "@/lib/auth";
import { minPayout, money, referralRules, referralSummary, rewardLabels } from "@/lib/referrals";
import { CopyButton } from "@/components/copy";
import { PayoutForm, RequestPayout, SharePoster } from "@/components/referrals";
import { featureOn } from "@/lib/features";
import { notFound } from "next/navigation";

export const metadata = { title: "Refer & earn · Knotfy" };

const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)] sm:p-6";
const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default async function ReferralsPage() {
  const user = await requireUser();
  if (!(await featureOn("referrals")) && user.role !== "admin") notFound();
  const [s, rules] = await Promise.all([referralSummary(user), referralRules()]);
  const rewardLabel = rewardLabels(rules);
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const link = `${app}/r/${s.code}`;
  const pitch = `I use Knotfy for my business: one link for my profile, products, all my socials and WhatsApp, and it shows which post brought each sale. Try it free for 7 days: ${link}`;
  const hasDetails = !!(s.payout.bank && s.payout.account && s.payout.name);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <p className="text-[13.5px] text-muted">Share Knotfy, get paid</p>
        <h1 className="mt-1 font-display text-[34px] font-semibold leading-none sm:text-[40px]">Refer &amp; earn</h1>
      </div>

      <section className="relative overflow-hidden rounded-[26px] bg-[#06140c] p-6 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(0,196,106,.35),transparent_65%)]" />
        <p className="relative text-[13px] font-medium uppercase tracking-[.14em] text-[#00c46a]">Your reward</p>
        <p className="relative mt-2 max-w-md text-[24px] font-semibold leading-tight tracking-[-0.02em] sm:text-[28px]">Get paid every time someone you invite subscribes.</p>
        <div className="relative mt-4 grid max-w-md grid-cols-3 gap-2">
          {(["starter", "pro", "business"] as const).map((t) => <div key={t} className="rounded-2xl bg-white/[.07] px-3 py-2.5"><p className="text-[11.5px] capitalize text-white/60">{t}</p><p className="text-[18px] font-semibold">{rewardLabel[t]}</p></div>)}
        </div>
        <p className="relative mt-2 max-w-md text-[13.5px] text-white/65">Sign-ups and free trials don&apos;t count; a real payment does. There&apos;s no limit on how many people you invite.</p>
        <div className="relative mt-5 flex items-center gap-2 rounded-full bg-white/10 p-1.5 pl-4">
          <code className="min-w-0 flex-1 truncate text-[14px] text-white">{link.replace(/^https?:\/\//, "")}</code>
          <CopyButton text={link} />
        </div>
        <p className="relative mt-4 text-[12px] font-medium uppercase tracking-[.12em] text-white/45">Share the link · it shows your poster as the preview</p>
        <div className="relative mt-2 flex flex-wrap gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(pitch)}`} target="_blank" rel="noopener" className="inline-flex h-10 items-center rounded-full bg-[#00c46a] px-4 text-[13.5px] font-semibold text-[#06140c]">Share on WhatsApp</a>
          <a href={`https://x.com/intent/post?text=${encodeURIComponent(pitch)}`} target="_blank" rel="noopener" className="inline-flex h-10 items-center rounded-full bg-white/10 px-4 text-[13.5px] font-medium">Post on X</a>
          <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`} target="_blank" rel="noopener" className="inline-flex h-10 items-center rounded-full bg-white/10 px-4 text-[13.5px] font-medium">Facebook</a>
        </div>
      </section>

      <section className={card}><SharePoster code={s.code} pitch={pitch} /></section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className={card}><p className="text-[12.5px] text-muted">Signed up</p><p className="mt-1 text-[26px] font-semibold tabular">{s.signups}</p></div>
        <div className={card}><p className="text-[12.5px] text-muted">Subscribed</p><p className="mt-1 text-[26px] font-semibold tabular">{s.subscribed}</p></div>
        <div className={`${card} col-span-2 sm:col-span-1`}><p className="text-[12.5px] text-muted">Earned so far</p><p className="mt-1 text-[26px] font-semibold tabular">{s.totals.length ? s.totals.map((t) => money(t.pending + t.available + t.requested + t.paid, t.currency)).join(" + ") : "0"}</p></div>
      </div>

      <section className={card}>
        <h2 className="text-[16px] font-semibold">Your money</h2>
        {s.totals.length === 0 ? (
          <p className="mt-1 text-[13.5px] text-muted">Nothing yet. When someone you invited pays for their first plan, your reward shows here.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {s.totals.map((t) => (
              <div key={t.currency} className="rounded-2xl bg-[#f6f6f3] p-4">
                <div className="grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
                  <div><p className="text-muted">Ready</p><p className="text-[17px] font-semibold text-ink">{money(t.available, t.currency)}</p></div>
                  <div><p className="text-muted">On hold</p><p className="text-[17px] font-semibold text-ink-2">{money(t.pending, t.currency)}</p></div>
                  <div><p className="text-muted">Asked for</p><p className="text-[17px] font-semibold text-ink-2">{money(t.requested, t.currency)}</p></div>
                  <div><p className="text-muted">Paid to you</p><p className="text-[17px] font-semibold text-ink-2">{money(t.paid, t.currency)}</p></div>
                </div>
                <div className="mt-3"><RequestPayout currency={t.currency} ready={t.available} min={minPayout(t.currency, rules)} readyLabel={money(t.available, t.currency)} minLabel={money(minPayout(t.currency, rules), t.currency)} hasDetails={hasDetails} /></div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-[12.5px] text-muted">Each reward is held for {rules.holdDays} days after the payment, in case of a refund, then it&apos;s ready to ask for. We send it to your account, usually within 3 working days.</p>
      </section>

      <section className={card}>
        <h2 className="text-[16px] font-semibold">Where to send your money</h2>
        <p className="mt-1 text-[13px] text-muted">Only you and the Knotfy team can see this.</p>
        <PayoutForm initial={s.payout} />
      </section>

      <section className={card}>
        <h2 className="text-[16px] font-semibold">How it works</h2>
        <ol className="mt-3 space-y-2.5 text-[13.5px] text-ink-2">
          {["Share your link with other sellers: on your Status, in groups, anywhere.", "They sign up with it and try Knotfy free for 7 days.", `When they pay for their first plan, you earn ${rewardLabel.starter} (Starter), ${rewardLabel.pro} (Pro) or ${rewardLabel.business} (Business). Outside Nigeria, the same share in their currency.`].map((t, i) => (
            <li key={i} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-white">{i + 1}</span><span className="pt-0.5">{t}</span></li>
          ))}
        </ol>
      </section>

      {s.recent.length > 0 && (
        <section className={card}>
          <h2 className="text-[16px] font-semibold">People you invited</h2>
          <ul className="mt-2 divide-y divide-black/[.05]">
            {s.recent.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-3 text-[13.5px]">
                <span className="min-w-0"><span className="font-medium">{r.name}</span> <span className="text-muted">· joined {when(r.joined)}</span></span>
                <span className={r.status === "subscribed" ? "font-medium text-brand" : "text-muted"}>{r.status === "subscribed" ? `+${r.reward}${r.rewardStatus === "pending" ? " · on hold" : r.rewardStatus === "paid" ? " · paid" : ""}` : "Trying Knotfy"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.requests.length > 0 && (
        <section className={card}>
          <h2 className="text-[16px] font-semibold">Payouts</h2>
          <ul className="mt-2 divide-y divide-black/[.05]">
            {s.requests.map((q) => (
              <li key={q.id} className="flex items-center justify-between py-3 text-[13.5px]"><span>{q.amount} <span className="text-muted">· {when(q.at)}</span></span><span className={q.status === "paid" ? "font-medium text-brand" : q.status === "rejected" ? "text-danger" : "text-muted"}>{q.status === "paid" ? "Paid" : q.status === "rejected" ? "Declined" : "On its way"}</span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
