import Link from "next/link";
import { db } from "@/lib/db";
import { ShowcaseStudio, type Saved } from "@/components/admin/showcase-studio";

export const dynamic = "force-dynamic";
// The full engine (plan, paint, check, retry) takes a minute or two.
export const maxDuration = 300;
export const metadata = { title: "Showcase · Admin" };

export default async function ShowcasePage() {
  const [designs, rows] = await Promise.all([
    db.posterTemplate.findMany({ where: { status: { in: ["library", "live"] }, sourceImage: { not: null } }, select: { id: true, name: true, category: true, status: true }, orderBy: { createdAt: "desc" }, take: 300 }),
    db.showcase.findMany({ where: { status: "ready" }, orderBy: { createdAt: "desc" }, take: 40 }),
  ]);
  const saved: Saved[] = rows.map((r) => ({ id: r.id, note: r.note, painter: r.painter, pro: `/api/poster-ai/${r.proImageId}`, starter: `/api/poster-ai/${r.starterImageId}`, published: r.published, costUsd: r.costUsd, createdAt: r.createdAt.toISOString(), design: designs.find((d) => d.id === r.templateId)?.name ?? "A library design" }));
  return (
    <div className="space-y-5">
      <div>
        <Link href="/admin/posters" className="text-[14px] text-muted">← Poster templates</Link>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Showcase</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Make the example in the upgrade pop-up. Pick a design from the library and press Generate: the full AI redesign remakes it for Knotfy (logo, knotfy.com, and the real Knotfy page on any phone or laptop screen, drawn in by our own code). Everything the design should keep, like icons and tick boxes, is put back from the original. Then fix any single area without repainting the rest, and a Signature version with the same message is made for the Starter side. Every pair is saved; publish one with a click and change it any time.</p>
      </div>
      <ShowcaseStudio designs={designs.map((d) => ({ id: d.id, name: d.name, preview: d.status === "library" ? `/api/poster/thumb/${d.id}` : `/api/poster/source/${d.id}` }))} saved={saved} />
    </div>
  );
}
