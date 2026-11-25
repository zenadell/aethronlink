import { db } from "@/lib/db";
import { aiOn } from "@/lib/ai";
import { expireWaitingDesigns, lagosDay, parseCaptions, parseCopy, scriptDay } from "@/lib/marketing/writer";
import { PLAYBOOK, phaseOf, POST_TIMES } from "@/lib/marketing/playbook";
import { MarketingComposer, MarketingPostCard, ScriptPanel, type PostCard } from "@/components/admin/marketing";
import { SocialAccounts, type SocialRow } from "@/components/admin/social-accounts";
import { callbackUrl, SOCIAL_INFO, SOCIALS } from "@/lib/social";
import { postMode } from "@/lib/marketing/autopost";

export const dynamic = "force-dynamic";
// Writing a post (and reading a screenshot) is an AI call.
export const maxDuration = 120;
export const metadata = { title: "Marketing · Admin" };

export default async function MarketingAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await expireWaitingDesigns().catch(() => null);
  const rows = await db.marketingPost.findMany({ orderBy: [{ day: "desc" }, { createdAt: "desc" }], take: 30, select: { id: true, day: true, status: true, source: true, topic: true, layout: true, copy: true, captions: true, postedTo: true, updatedAt: true, playDay: true, format: true, design: true, choices: true, designError: true, results: true } });
  const today = lagosDay();
  const cards: PostCard[] = rows.map((r) => ({ id: r.id, day: r.day, status: r.status, source: r.source, topic: r.topic, layout: r.layout, copy: parseCopy(r.copy), captions: parseCaptions(r.captions), postedTo: r.postedTo.split(",").filter(Boolean), version: `${r.updatedAt.getTime()}${r.design}`, playDay: r.playDay, format: r.format, design: r.design, choices: r.choices.split(",").filter(Boolean), designError: r.designError, times: POST_TIMES, results: JSON.parse(r.results || "{}") }));
  const conns = await db.socialConnection.findMany();
  const socialRows: SocialRow[] = SOCIALS.map((p) => {
    const c = conns.find((x) => x.platform === p);
    return { platform: p, ...SOCIAL_INFO[p], callback: callbackUrl(p), clientId: c?.clientId ?? "", hasSecret: !!c?.clientSecret, status: c?.status ?? "none", accountName: c?.accountName ?? "", lastError: c?.lastError ?? "", expires: c?.expiresAt ? c.expiresAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }) : null };
  });
  const mode = await postMode();
  const flashName = sp.social && sp.social in SOCIAL_INFO ? SOCIAL_INFO[sp.social as keyof typeof SOCIAL_INFO].name : null;
  const flash = flashName ? { platform: sp.social!, ok: sp.ok === "1", text: sp.ok === "1" ? `${flashName} is connected. The agent posts there from now on.` : `${flashName}: ${sp.err ?? "couldn't connect."}` } : null;
  const connectedCount = conns.filter((c) => c.status === "connected").length;
  const n = await scriptDay(today);
  const script = { day: n, total: PLAYBOOK.length, phase: n ? phaseOf(n) : null, days: PLAYBOOK.map((d) => ({ day: d.day, title: d.title, pillar: d.pillar, format: d.format, hook: d.hook })) };
  const toPost = cards.filter((c) => c.status === "draft" || c.status === "approved");
  const done = cards.filter((c) => c.status === "posted" || c.status === "skipped");
  const postedThisWeek = done.filter((c) => c.status === "posted" && c.day >= lagosDay(new Date(Date.now() - 6 * 864e5))).length;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-muted">Knotfy markets Knotfy</p>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Marketing</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Every morning at 6 the next post of the 60-day launch script is ready here, with an image and a caption for each platform. Connected accounts get it automatically: X and LinkedIn at 8am, the rest at 7pm. On designer days you get an email to approve the paid poster first.</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {([["To post", toPost.length], ["Posted this week", postedThisWeek], ["Today", cards.some((c) => c.day === today) ? "Ready" : "Coming"]] as [string, string | number][]).map(([k, v]) => (
          <div key={k} className="glass-card rounded-[22px] p-4"><p className="text-[12.5px] text-muted">{k}</p><p className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">{v}</p></div>
        ))}
      </div>

      {!aiOn() && <p className="rounded-2xl bg-warn-soft px-4 py-3 text-[13.5px] text-warn">AI is off in this environment, so posts can&apos;t be written here.</p>}
      <ScriptPanel s={script} />
      <SocialAccounts rows={socialRows} mode={mode} flash={flash} />
      <MarketingComposer />

      {toPost.length > 0 && <h2 className="px-1 pt-2 text-[15px] font-semibold">To post</h2>}
      {toPost.map((p) => <MarketingPostCard key={`${p.id}-${p.version}`} p={p} canPost={connectedCount > 0} />)}
      {done.length > 0 && <h2 className="px-1 pt-4 text-[15px] font-semibold text-muted">Done</h2>}
      {done.map((p) => <MarketingPostCard key={`${p.id}-${p.version}`} p={p} canPost={connectedCount > 0} />)}
      {!cards.length && <p className="py-10 text-center text-[14px] text-muted">No posts yet. Tomorrow morning&apos;s will appear here, or make one now above.</p>}
    </div>
  );
}
