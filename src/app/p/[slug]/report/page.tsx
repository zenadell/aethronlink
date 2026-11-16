import Link from "next/link";
import { notFound } from "next/navigation";
import { getTrustPage } from "@/lib/trust";
import { ReportForm } from "@/components/report-form";

export const metadata = { title: "Report a seller · AethronLink", robots: { index: false } };

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = await getTrustPage(slug);
  if (!t) notFound();
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <Link href={`/p/${slug}`} className="text-sm text-muted hover:text-ink">← Back to {t.link.title}</Link>
      <h1 className="font-display mt-4 text-[26px] font-semibold">Report a problem</h1>
      <p className="mb-6 mt-2 text-muted">Reports are private. The seller doesn&apos;t see who sent them.</p>
      <ReportForm slug={t.link.slug} />
    </main>
  );
}
