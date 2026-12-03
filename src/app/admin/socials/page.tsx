import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { SubmitButton } from "@/components/admin/submit-button";
import { PLATFORMS, readSocials, type SocialKey } from "@/lib/socials";
import { checkSocial, socialName, VERIFIABLE } from "@/lib/social-check";
import { markSocialBroken, markSocialFine } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Social checks · Admin" };

/**
 * Are the social links on seller pages real? TikTok, YouTube, Telegram and websites are checked by
 * themselves every day. Instagram (and X, Facebook…) hide behind logins, so the team checks those here:
 * open it, then "Looks fine" or "Broken" (the seller gets a pop-up and an email with a button to fix it).
 */
export default async function SocialChecks() {
  await requireAdmin();
  const links = await db.link.findMany({ where: { status: "active", user: { suspendedAt: null } }, select: { id: true, title: true, slug: true, socials: true, instagram: true, tiktok: true }, orderBy: { createdAt: "desc" }, take: 300 });
  const keys = await db.setting.findMany({ where: { OR: [{ key: { startsWith: "socialok:" } }, { key: { startsWith: "socialbad:" } }] } });
  const okOf = (id: string) => { const r = keys.find((k) => k.key === `socialok:${id}`); try { return r ? (JSON.parse(r.value) as string[]) : []; } catch { return []; } };
  const told = (id: string, p: string, h: string) => keys.find((k) => k.key === `socialbad:${id}:${p}:${h.toLowerCase()}`);
  const rows = links.flatMap((l) => readSocials(l.socials, { instagram: l.instagram ?? undefined, tiktok: l.tiktok ?? undefined }).map((s) => ({ l, p: s.p as SocialKey, h: s.h })));
  const manual = rows.filter((r) => !VERIFIABLE.includes(r.p));
  const toCheck = manual.filter((r) => !okOf(r.l.id).includes(`${r.p}:${r.h}`) && !told(r.l.id, r.p, r.h));
  const doneManual = manual.length - toCheck.length;
  // TikTok: checked live here too, with whose profile each link opens (catches "real, but not theirs").
  const tiktok = await Promise.all(rows.filter((r) => r.p === "tiktok").slice(0, 40).map(async (r) => ({ ...r, res: await checkSocial("tiktok", r.h).catch(() => "unknown" as const), name: await socialName("tiktok", r.h).catch(() => null) })));
  const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]";
  const btn = "h-9 rounded-full px-3 text-[12.5px] font-semibold";
  const Row = ({ r, extra }: { r: (typeof rows)[number]; extra?: React.ReactNode }) => (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div className="min-w-0"><p className="truncate text-[14px] font-medium">{r.l.title} <span className="font-normal text-muted">· {PLATFORMS[r.p].name} {PLATFORMS[r.p].show(r.h)}</span></p>{extra}</div>
      <div className="flex flex-wrap gap-2">
        <a href={PLATFORMS[r.p].url(r.h)} target="_blank" rel="noreferrer" className={`${btn} flex items-center bg-black/[.05] font-medium`}>Open ↗</a>
        {told(r.l.id, r.p, r.h) ? <span className={`${btn} flex items-center bg-[#fff4d6] text-[#8a5a00]`}>Told {new Date(told(r.l.id, r.p, r.h)!.value).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span> : (
          <>
            {!VERIFIABLE.includes(r.p) && <form action={markSocialFine}><input type="hidden" name="linkId" value={r.l.id} /><input type="hidden" name="p" value={r.p} /><input type="hidden" name="h" value={r.h} /><SubmitButton className={`${btn} bg-[#e3f9ee] text-[#05663a]`} pendingText="Saving…">Looks fine</SubmitButton></form>}
            <form action={markSocialBroken}><input type="hidden" name="linkId" value={r.l.id} /><input type="hidden" name="p" value={r.p} /><input type="hidden" name="h" value={r.h} /><SubmitButton className={`${btn} bg-ink text-white`} pendingText="Telling…">Broken: tell them</SubmitButton></form>
          </>
        )}
      </div>
    </li>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold">Social checks</h1>
        <p className="text-[13.5px] text-muted">A social link that leads nowhere costs a seller buyers&apos; trust. TikTok, YouTube, Telegram and websites are checked automatically every day, and the seller is told by themselves. Instagram, X and Facebook hide pages behind a login, so check those here: <b>Open</b> it (signed in to Instagram on this browser helps), then <b>Looks fine</b> or <b>Broken: tell them</b> (a pop-up and an email naming the link, with a button to fix it).</p>
      </div>
      <section className={card}>
        <p className="text-[15px] font-semibold">To check ({toCheck.length})</p>
        <p className="mt-0.5 text-[12.5px] text-muted">{doneManual} already confirmed or flagged. Links sellers confirmed themselves with &ldquo;Check it opens&rdquo; don&apos;t appear here.</p>
        <ul className="mt-1 divide-y divide-black/[.05]">
          {toCheck.map((r) => <Row key={`${r.l.id}:${r.p}:${r.h}`} r={r} />)}
          {!toCheck.length && <li className="py-5 text-center text-[13px] text-muted">All checked.</li>}
        </ul>
      </section>
      <section className={card}>
        <p className="text-[15px] font-semibold">TikTok (checked automatically)</p>
        <ul className="mt-1 divide-y divide-black/[.05]">
          {tiktok.map((r) => <Row key={`${r.l.id}:tt:${r.h}`} r={r} extra={<p className={`text-[12.5px] ${r.res === "missing" ? "text-[#b42318]" : "text-muted"}`}>{r.res === "ok" ? `✓ Opens: ${r.name ?? "a public profile"}` : r.res === "missing" ? "✕ Doesn't open (misspelled, deleted or private)" : "Couldn't check right now"}</p>} />)}
          {!tiktok.length && <li className="py-5 text-center text-[13px] text-muted">No TikTok links yet.</li>}
        </ul>
      </section>
    </div>
  );
}
