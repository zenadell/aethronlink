import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isSize, parseDoc, type SizeKey } from "@/lib/posters/schema";
import { TemplateEditor } from "@/components/posters/template-editor";

export const dynamic = "force-dynamic";
// Server actions on this page run the one-off vision draft and the poster-tools service (a sleeping free Space can take a minute to wake).
export const maxDuration = 300;
export const metadata = { title: "Edit poster template · Admin" };

export default async function PosterTemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await db.posterTemplate.findUnique({
    where: { id },
    select: { id: true, name: true, category: true, sizes: true, layers: true, mode: true, sourceUrl: true, licenceNote: true, licenceConfirmedAt: true, notes: true, status: true, createdAt: true, sourceImage: false },
  });
  if (!t) notFound();
  const hasSource = (await db.posterTemplate.count({ where: { id, sourceImage: { not: null } } })) > 0;
  return (
    <TemplateEditor
      id={t.id}
      initialDoc={parseDoc(t.layers)}
      initialMeta={{ name: t.name, category: t.category, sizes: t.sizes.split(",").filter(isSize) as SizeKey[], mode: t.mode === "licensed" ? "licensed" : "reference", sourceUrl: t.sourceUrl, licenceNote: t.licenceNote }}
      status={t.status === "live" ? "live" : "draft"}
      licenceConfirmed={!!t.licenceConfirmedAt}
      notes={t.notes}
      hasSource={hasSource}
    />
  );
}
