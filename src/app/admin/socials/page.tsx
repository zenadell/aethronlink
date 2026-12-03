import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { SubmitButton } from "@/components/admin/submit-button";
import { PLATFORMS, readSocials, type SocialKey } from "@/lib/socials";
import { checkSocial, socialName, VERIFIABLE } from "@/lib/social-check";
import { confirmInstagramNow, disconnectInstagram, markSocialBroken, markSocialFine, saveInstagramConnection } from "./actions";
import { igConfig, igLookup } from "@/lib/instagram-lookup";

export const dynamic = "force-dynamic";
export const metadata = { title: "Social checks · Admin" };

/**
 * Are the social links on seller pages real? TikTok, YouTube, Telegram and websites are checked by
 * themselves every day. Instagram (and X, Facebook…) hide behind logins, so the team checks those here:
 * open it, then "Looks fine" or "Broken" (the seller gets a pop-up and an email with a button to fix it).
 */
export default async function SocialChecks({ searchParams }: { searchParams: Promise<{ ig?: string }> }) {
  await requireAdmin();
  const { ig: igMsg } = await searchParams;
  const igCfg = await igConfig();
  const links = await db.link.findMany({ where: { status: "active", user: { suspendedAt: null } }, select: { id: true, title: true, slug: true, socials: true, instagram: true, tiktok: true }, orderBy: { createdAt: "desc" }, take: 300 });
  const keys = await db.setting.findMany({ where: { OR: [{ key: { startsWith: "socialok:" } }, { key: { startsWith: "socialbad:" } }] } });
  const okOf = (id: string) => { const r = keys.find((k) => k.key === `socialok:${id}`); try { return r ? (JSON.parse(r.value) as string[]) : []; } catch { return []; } };
  const told = (id: string, p: string, h: string) => keys.find((k) => k.key === `socialbad:${id}:${p}:${h.toLowerCase()}`);
  const rows = links.flatMap((l) => readSocials(l.socials, { instagram: l.instagram ?? undefined, tiktok: l.tiktok ?? undefined }).map((s) => ({ l, p: s.p as SocialKey, h: s.h })));
  const manual = rows.filter((r) => !VERIFIABLE.includes(r.p));
  const toCheck = manual.filter((r) => !okOf(r.l.id).includes(`${r.p}:${r.h}`) && !told(r.l.id, r.p, r.h));
  const doneManual = manual.length - toCheck.length;
  // With Instagram connected: ask Instagram about each unchecked Instagram link (business/creator accounts answer).
  const igSays = new Map<string, Awaited<ReturnType<typeof igLookup>>>();
  if (igCfg) for (const r of toCheck.filter((x) => x.p === "instagram").slice(0, 25)) igSays.set(`${r.l.id}:${r.h}`, await igLookup(r.h, igCfg));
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
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold">Instagram connection {igCfg ? <span className="ml-1 rounded-full bg-[#e3f9ee] px-2 py-0.5 text-[11.5px] text-[#05663a]">Connected</span> : <span className="ml-1 rounded-full bg-black/[.06] px-2 py-0.5 text-[11.5px] text-muted">Not connected</span>}</p>
            <p className="mt-0.5 text-[12.5px] text-muted">Meta&apos;s official API, through Knotfy&apos;s Instagram business account. Business and creator accounts confirm themselves every day; personal accounts and typos still need a look below.</p>
          </div>
          {igCfg && <div className="flex gap-2"><form action={confirmInstagramNow}><SubmitButton className={`${btn} bg-ink text-white`} pendingText="Checking…">Check all now</SubmitButton></form><form action={disconnectInstagram}><SubmitButton className={`${btn} bg-black/[.05] text-ink`} pendingText="…">Disconnect</SubmitButton></form></div>}
        </div>
        {igMsg && <p className="mt-3 rounded-[14px] bg-[#f3f6f4] px-3.5 py-2.5 text-[13px]">{igMsg}</p>}
        <form action={saveInstagramConnection} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_2fr_auto]">
          <input name="igId" inputMode="numeric" placeholder="Instagram account ID (numbers)" className="h-10 rounded-full bg-black/[.04] px-4 text-[13.5px] outline-none" />
          <input name="token" type="password" autoComplete="off" placeholder={igCfg ? "New access token (to replace)" : "Access token"} className="h-10 rounded-full bg-black/[.04] px-4 text-[13.5px] outline-none" />
          <SubmitButton className={`${btn} h-10 bg-[#0a9f5c] text-white`} pendingText="Testing…">{igCfg ? "Replace" : "Connect"}</SubmitButton>
        </form>
        <p className="mt-2 text-[11.5px] text-muted">Saved encrypted. Before saving, it looks up @instagram to prove the connection works.</p>
      </section>
      <section className={card}>
        <p className="text-[15px] font-semibold">To check ({toCheck.length})</p>
        <p className="mt-0.5 text-[12.5px] text-muted">{doneManual} already confirmed or flagged. Links sellers confirmed themselves with &ldquo;Check it opens&rdquo; don&apos;t appear here.</p>
        <ul className="mt-1 divide-y divide-black/[.05]">
          {toCheck.map((r) => {
            const s = igSays.get(`${r.l.id}:${r.h}`);
            const note = !s ? null : s.status === "found" ? <p className="text-[12.5px] text-[#05663a]">✓ Instagram: {s.name}{s.followers != null ? ` · ${s.followers.toLocaleString()} followers` : ""}. Tap Looks fine if it&apos;s theirs.</p>
              : s.status === "not_found" ? <p className="text-[12.5px] text-[#8a5a00]">Instagram doesn&apos;t know this as a business account: misspelled, deleted or a personal account. Open it to see.</p>
              : <p className="text-[12.5px] text-muted">{s.status === "off" ? "" : s.message}</p>;
            return <Row key={`${r.l.id}:${r.p}:${r.h}`} r={r} extra={note} />;
          })}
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
