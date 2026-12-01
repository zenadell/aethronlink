import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { DEFAULT_PERK, launchNow } from "@/lib/launch";
import { AddTester, EmailLaunch, LaunchSettings, RowActions } from "@/components/admin/launch-admin";

export const dynamic = "force-dynamic";
const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:p-6";
const when = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default async function AdminLaunch() {
  await requireAdmin();
  const [l, rows] = await Promise.all([launchNow(), db.waitlist.findMany({ orderBy: [{ refs: "desc" }, { createdAt: "asc" }] })]);
  const local = l.at ? new Date(new Date(l.at).getTime() + 36e5).toISOString().slice(0, 16) : ""; // shown in Lagos time
  const testers = rows.filter((r) => r.tester);
  const list = rows.filter((r) => r.source !== "tester" || !r.tester);
  const today = rows.filter((r) => r.createdAt.getTime() > Date.now() - 864e5).length;
  const accounts = new Set((await db.user.findMany({ where: { email: { in: testers.map((t) => t.email) } }, select: { email: true } })).map((u) => u.email.toLowerCase()));
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold">Launch</h1>
        <p className="text-[13.5px] text-muted">{l.soon ? `Coming soon is ON${l.at ? `: opens ${new Date(l.at).toLocaleString("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} (Lagos)` : ""}.` : "Knotfy is open to everyone."} {list.length} on the waiting list · {today} joined today · {rows.filter((r) => r.handle).length} reserved a name</p>
      </div>

      <section className={card}><LaunchSettings on={l.on} at={local} perk={l.perk === DEFAULT_PERK ? "" : l.perk} defaultPerk={DEFAULT_PERK} /></section>

      <section className={card}>
        <h2 className="text-[16px] font-semibold">Testers ({testers.length})</h2>
        <p className="mt-1 text-[13px] text-muted">Testers can sign up and use Knotfy before launch. Access is tied to their email: they must sign in as that exact email (Google, or confirming it by email), so forwarding the invite gives nobody else access. Remove a tester to lock them out again.</p>
        <div className="mt-3"><AddTester /></div>
        {testers.length > 0 && (
          <ul className="mt-3 divide-y divide-black/[.05]">
            {testers.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px]">
                <span className="min-w-0"><span className="font-medium">{t.email}</span> <span className="text-muted">· invited {t.testerAt ? when(t.testerAt) : ""} · {accounts.has(t.email) ? "has an account" : "hasn't signed up yet"}</span></span>
                <RowActions id={t.id} email={t.email} tester />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-[16px] font-semibold">Waiting list ({list.length})</h2><EmailLaunch left={rows.filter((r) => !r.launchMailAt && r.source !== "tester").length} /></div>
        <p className="mt-1 text-[12.5px] text-muted">Emails go out by themselves: a welcome when someone joins, &ldquo;hours to go&rdquo; when launch is under 12 hours away, and &ldquo;the doors are open&rdquo; the moment it opens. Free Resend sends up to 100 emails a day, so a big list goes out over a few days unless you upgrade.</p>
        {list.length === 0 ? <p className="mt-2 text-[13.5px] text-muted">Nobody yet. Share knotfy.com once Coming soon is on.</p> : (
          <ul className="mt-3 divide-y divide-black/[.05]">
            {list.map((w, i) => (
              <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px]">
                <span className="min-w-0"><span className="mr-2 font-semibold tabular-nums text-muted">#{i + 1}</span><span className="font-medium">{w.email}</span>{w.handle && <span className="text-brand"> · knotfy.com/{w.handle}</span>}<span className="text-muted"> · {when(w.createdAt)}{w.refs ? ` · invited ${w.refs}` : ""}{w.country ? ` · ${w.country}` : ""}{w.launchMailAt ? " · emailed" : ""}{w.nudges >= 99 ? " · has a page" : w.nudges ? ` · ${w.nudges} follow-up${w.nudges > 1 ? "s" : ""}` : ""}</span></span>
                <RowActions id={w.id} email={w.email} tester={w.tester} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
