import { db } from "@/lib/db";
import { aiOn } from "@/lib/ai";
import { lagosDay, parseCaptions, parseCopy } from "@/lib/marketing/writer";
import { MarketingComposer, MarketingPostCard, type PostCard } from "@/components/admin/marketing";

export const dynamic = "force-dynamic";
// Writing a post (and reading a screenshot) is an AI call.
export const maxDuration = 120;
export const metadata = { title: "Marketing · Admin" };

export default async function MarketingAdmin() {
  const rows = await db.marketingPost.findMany({ orderBy: [{ day: "desc" }, { createdAt: "desc" }], take: 30, select: { id: true, day: true, status: true, source: true, topic: true, layout: true, copy: true, captions: true, postedTo: true, updatedAt: true } });
  const today = lagosDay();
  const cards: PostCard[] = rows.map((r) => ({ id: r.id, day: r.day, status: r.status, source: r.source, topic: r.topic, layout: r.layout, copy: parseCopy(r.copy), captions: parseCaptions(r.captions), postedTo: r.postedTo.split(",").filter(Boolean), version: String(r.updatedAt.getTime()) }));
  const toPost = cards.filter((c) => c.status === "draft" || c.status === "approved");
  const done = cards.filter((c) => c.status === "posted" || c.status === "skipped");
  const postedThisWeek = done.filter((c) => c.status === "posted" && c.day >= lagosDay(new Date(Date.now() - 6 * 864e5))).length;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-muted">Knotfy markets Knotfy</p>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Marketing</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Every morning a new post is ready here: a branded image and a caption for each platform, written from what Knotfy really does. Download, copy, post, tick. Automatic posting to Instagram, Facebook and Threads comes once those accounts are connected.</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {([["To post", toPost.length], ["Posted this week", postedThisWeek], ["Today", cards.some((c) => c.day === today) ? "Ready" : "Coming"]] as [string, string | number][]).map(([k, v]) => (
          <div key={k} className="glass-card rounded-[22px] p-4"><p className="text-[12.5px] text-muted">{k}</p><p className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">{v}</p></div>
        ))}
      </div>

      {!aiOn() && <p className="rounded-2xl bg-warn-soft px-4 py-3 text-[13.5px] text-warn">AI is off in this environment, so posts can&apos;t be written here.</p>}
      <MarketingComposer />

      {toPost.length > 0 && <h2 className="px-1 pt-2 text-[15px] font-semibold">To post</h2>}
      {toPost.map((p) => <MarketingPostCard key={`${p.id}-${p.version}`} p={p} />)}
      {done.length > 0 && <h2 className="px-1 pt-4 text-[15px] font-semibold text-muted">Done</h2>}
      {done.map((p) => <MarketingPostCard key={`${p.id}-${p.version}`} p={p} />)}
      {!cards.length && <p className="py-10 text-center text-[14px] text-muted">No posts yet. Tomorrow morning&apos;s will appear here, or make one now above.</p>}
    </div>
  );
}
