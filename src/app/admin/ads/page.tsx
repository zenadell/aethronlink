import { db } from "@/lib/db";
import { aiOn } from "@/lib/ai";
import { toolsOn } from "@/lib/posters/tools";
import { AdStudio } from "@/components/admin/ad-studio";

export const dynamic = "force-dynamic";
// Opening a new finished poster runs the poster-tools service once (a sleeping free Space can take a minute to wake).
export const maxDuration = 300;
export const metadata = { title: "Ad posters · Admin" };

const ago = (d: Date) => {
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  return m < 60 ? `${Math.max(1, m)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
};

export default async function AdPostersPage() {
  const [designs, recent] = await Promise.all([
    db.posterTemplate.findMany({ where: { sourceImage: { not: null }, OR: [{ status: "library" }, { mode: "licensed" }] }, select: { id: true, name: true, status: true }, orderBy: { createdAt: "desc" }, take: 400 }),
    db.adPoster.findMany({ where: { kind: "swap" }, select: { id: true, name: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 12 }),
  ]);
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-muted">Marketing · our own ads</p>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Ad posters</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Posters for Knotfy&apos;s own advertising, not sellers&apos;. Use a Knotfy design, or take a finished Pinterest-style poster and change only its words: the designer&apos;s fonts, colours and layout stay exactly as they are. Every download is a full-size PNG for Instagram, Facebook, TikTok and WhatsApp Status.</p>
      </div>
      <AdStudio
        ai={aiOn()}
        tools={toolsOn()}
        designs={designs.map((d) => ({ id: d.id, name: d.name, preview: d.status === "library" ? `/api/poster/thumb/${d.id}` : `/api/poster/source/${d.id}` }))}
        recent={recent.map((r) => ({ id: r.id, name: r.name, when: ago(r.updatedAt) }))}
      />
    </div>
  );
}
