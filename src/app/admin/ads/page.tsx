import { db } from "@/lib/db";
import { aiOn } from "@/lib/ai";
import { toolsOn } from "@/lib/posters/tools";
import { AdStudio } from "@/components/admin/ad-studio";
import type { Saved } from "@/components/admin/showcase-studio";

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
  // Pinterest posters are remade by the GPT image engine (the same one as the Showcase and sellers' AI posters).
  const rows = await db.showcase.findMany({ where: { status: "ready" }, orderBy: { createdAt: "desc" }, take: 40 });
  const saved: Saved[] = rows.map((r) => ({ id: r.id, note: r.note, painter: r.painter, pro: `/api/poster-ai/${r.proImageId}`, starter: `/api/poster-ai/${r.starterImageId}`, published: r.published, costUsd: r.costUsd, createdAt: r.createdAt.toISOString(), design: designs.find((d) => d.id === r.templateId)?.name ?? "A library design" }));
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-muted">Marketing · our own ads</p>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Ad posters</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Posters for Knotfy&apos;s own advertising, not sellers&apos;. Use a Knotfy design, or take a finished Pinterest-style poster and tell the AI what it should say: the GPT image engine remakes it for Knotfy, and you can fix any single area after. Every download is a full-size PNG for Instagram, Facebook, TikTok and WhatsApp Status.</p>
      </div>
      <AdStudio
        ai={aiOn()}
        tools={toolsOn()}
        designs={designs.map((d) => ({ id: d.id, name: d.name, preview: d.status === "library" ? `/api/poster/thumb/${d.id}` : `/api/poster/source/${d.id}` }))}
        recent={recent.map((r) => ({ id: r.id, name: r.name, when: ago(r.updatedAt) }))}
        saved={saved}
      />
    </div>
  );
}
