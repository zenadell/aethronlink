import Link from "next/link";
import { db } from "@/lib/db";
import { retryWelcomes, segmentCounts, sendTestEmail } from "../actions";
import { PRESETS } from "@/lib/admin/segments";
import { Composer } from "@/components/admin/composer";
import { DirectComposer } from "@/components/admin/direct-composer";
import { founder, team } from "@/lib/mail";

export const dynamic = "force-dynamic";

export default async function Emails({ searchParams }: { searchParams: Promise<{ test?: string; to?: string; preset?: string }> }) {
  const { test, to, preset } = await searchParams;
  const [counts, kinds, failures, missedWelcome, sent] = await Promise.all([
    segmentCounts(),
    db.emailLog.groupBy({ by: ["kind"], where: { sentAt: { gte: new Date(Date.now() - 30 * 864e5) } }, _count: true }),
    db.emailFailure.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
    db.user.count({ where: { emailVerifiedAt: { gte: new Date(Date.now() - 7 * 864e5) }, emailLogs: { none: { kind: "welcome" } } } }),
    db.adminEmail.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const sender = process.env.EMAIL_FROM ?? "Knotfy <hello@knotfy.com> (default)";
  const live = !!process.env.RESEND_API_KEY;
  const unsub = await db.user.count({ where: { emailTips: false } });
  return (
    <div className="space-y-5">
      <div><h1 className="text-[34px] font-semibold leading-none tracking-[-0.04em]">Emails</h1><p className="mt-2 text-[14px] text-muted">Announcements go out as optional emails: they include an unsubscribe link and skip people who opted out ({unsub}).</p></div>
      <section className="rounded-[26px] bg-[#0b1a12] p-5 text-white sm:p-6">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#5ee39a]">Quick send</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {[
            { k: "menu", t: "New menu announcement", d: "A before-and-after picture of the new ☰ menu, by email and dashboard pop-up. The button opens the menu on their phone." },
            { k: "bio", t: "Link in bio reminder", d: "Each seller's own link (knotfy.com/their-name) and how to paste it in their Instagram and TikTok bio." },
            { k: "helper", t: "Smart helper launch", d: "Tells sellers Knotfy now notices when they're stuck and helps. The button starts a walk-through of their page. Switch on Smart helper in Features first." },
            { k: "winback", t: "Win back: finish your page", d: "For people who signed up but never finished a page: we'll set it up with them, step by step. Switch on Smart helper in Features first." },
          ].map((c) => (
            <div key={c.k} className="flex flex-col rounded-[20px] bg-white/[.06] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]">
              <h2 className="text-[16.5px] font-semibold">{c.t}</h2>
              <p className="mt-1 flex-1 text-[13px] leading-relaxed text-white/70">{c.d} {c.k === "winback" ? `To everyone who signed up without a page (${counts.new ?? 0}).` : `To everyone with a page (${counts.haspage ?? 0}).`}</p>
              <Link href={`/admin/emails?preset=${c.k}#compose`} className="mt-3 flex h-10 w-fit items-center rounded-full bg-white px-4 text-[13.5px] font-semibold text-[#0b1a12]">Preview and send</Link>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-white/55">You always see the preview first, can send yourself a test, and must tick the confirm box before anyone gets it.</p>
      </section>
      <div className="flex flex-wrap gap-2">
        {kinds.sort((a, b) => b._count - a._count).map((k) => <span key={k.kind} className="rounded-full bg-white px-3 py-1.5 text-[12.5px] text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">{k.kind.replace(/_/g, " ")} <b className="tabular text-ink">{k._count}</b></span>)}
        {!kinds.length && <span className="text-[13px] text-muted">No emails sent in the last 30 days.</span>}
      </div>
      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold">Delivery health</h2>
            <p className="mt-1 break-all text-[13px] text-muted">Sending from <b className="text-ink">{sender}</b>{live ? " via Resend" : " (no RESEND_API_KEY: emails are only logged)"}. The domain in this address must be verified in Resend, or every email is refused.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <form action={sendTestEmail}><button className="h-10 rounded-full bg-ink px-4 text-[13px] font-semibold text-white">Send me a test email</button></form>
            {missedWelcome > 0 && <form action={retryWelcomes}><button className="h-10 rounded-full bg-brand px-4 text-[13px] font-semibold text-white">Resend {missedWelcome} missed welcome email{missedWelcome === 1 ? "" : "s"}</button></form>}
          </div>
        </div>
        {test && <p className={`mt-3 rounded-2xl px-4 py-3 text-[13.5px] ${test.startsWith("failed") ? "bg-warn-soft text-warn" : "bg-brand-soft text-brand"}`}>Test email {test}</p>}
        <h3 className="mt-5 text-[14px] font-semibold">Recent failures</h3>
        {!failures.length ? <p className="mt-1 text-[13px] text-muted">None. Every email the provider was given went out.</p> : (
          <ul className="mt-2 divide-y divide-black/[.06]">
            {failures.map((f) => (
              <li key={f.id} className="py-2.5 text-[13px]">
                <div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{f.kind.replace(/_/g, " ")} · <span className="text-muted">{f.to}</span></span><span className="text-muted">{f.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span></div>
                <p className="mt-0.5 break-words text-warn">{f.status ? `${f.status}: ` : ""}{f.reason || "No reason given"}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <DirectComposer prefillTo={(to ?? "").slice(0, 200)} sigs={{ team: team(), founder: founder() }} sender={sender.replace(" (default)", "")} />

      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">Sent</h2>
        {!sent.length ? <p className="mt-1 text-[13px] text-muted">Emails you write above appear here.</p> : (
          <ul className="mt-2 divide-y divide-black/[.06]">
            {sent.map((m) => (
              <li key={m.id}>
                <details className="group py-2.5">
                  <summary className="flex cursor-pointer list-none flex-wrap items-baseline justify-between gap-2 text-[13.5px]">
                    <span className="min-w-0"><b className="font-medium">{m.subject}</b> <span className="text-muted">to {m.to}</span>{m.status === "failed" && <span className="ml-2 rounded-full bg-danger-soft px-2 py-0.5 text-[11.5px] text-danger">Not sent</span>}</span>
                    <span className="text-[12.5px] text-muted">{m.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} · {m.signedAs === "founder" ? "as founder" : "as team"}</span>
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap rounded-2xl bg-white p-4 text-[13.5px] text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">{m.body}</p>
                  {m.error && <p className="mt-1 text-[12.5px] text-danger">{m.error}</p>}
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div id="announce" className="scroll-mt-24 pt-3">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Email everyone (Announcements)</h2>
        <p className="mt-1 text-[13.5px] text-muted">One message to a whole group of sellers (everyone, everyone with a page, trials…), personalised for each person, by email and, if you like, as a dashboard pop-up. Use &ldquo;Send me a test&rdquo; first.</p>
      </div>
      <Composer counts={counts} preset={preset && preset in PRESETS ? (preset as keyof typeof PRESETS) : undefined} />
    </div>
  );
}
