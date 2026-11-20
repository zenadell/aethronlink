import Link from "next/link";
import { db } from "@/lib/db";
import { aiOn } from "@/lib/ai";
import { PosterUploader } from "@/components/posters/uploader";
import { loadStarterTemplates } from "./actions";

export const dynamic = "force-dynamic";
// Server actions on this page run the one-off vision draft and the poster-tools service (a sleeping free Space can take a minute to wake).
export const maxDuration = 300;
export const metadata = { title: "Poster templates · Admin" };

export default async function PostersAdmin() {
  const rows = await db.posterTemplate.findMany({ orderBy: [{ status: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, category: true, sizes: true, mode: true, status: true, updatedAt: true } });
  const live = rows.filter((r) => r.status === "live").length;
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-muted">Studio · poster maker</p>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Poster templates</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Upload finished designs (Canva downloads, saved references). Each one is converted once into an editable, layered template. Sellers&apos; details fill the role layers; the design itself never changes unless they ask.</p>
      </div>

      <PosterUploader aiOn={aiOn()} />

      <form action={loadStarterTemplates} className="flex flex-wrap items-center gap-3">
        <button className="h-10 rounded-full bg-brand px-5 text-[13.5px] font-semibold text-white">Add starter templates (live)</button>
        <span className="text-[13px] text-muted">Puts 2 ready-made original designs live so sellers can make posters right away.</span>
      </form>

      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Templates</h2><span className="text-[13px] text-muted">{live} live · {rows.length - live} draft</span></div>
        {!rows.length ? <p className="mt-6 text-center text-[13.5px] text-muted">No templates yet. Upload a design above to start.</p> : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {rows.map((t) => (
              <Link key={t.id} href={`/admin/posters/${t.id}`} className="group overflow-hidden rounded-[18px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07)] transition hover:shadow-[0_0_0_1px_rgba(17,24,20,.14),0_10px_24px_-14px_rgba(0,0,0,.3)]">
                <div className="bg-[#efece6]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/poster?template=${t.id}&scale=0.35&v=${t.updatedAt.getTime()}`} alt="" loading="lazy" className="w-full" />
                </div>
                <div className="p-3">
                  <p className="truncate text-[13.5px] font-medium">{t.name}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${t.status === "live" ? "bg-brand-soft text-brand-ink" : "bg-black/[.05] text-muted"}`}>{t.status === "live" ? "Live" : "Draft"}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${t.mode === "licensed" ? "bg-warn-soft text-warn" : "bg-[#eef5ff] text-[#0a6fd6]"}`}>{t.mode === "licensed" ? "Licensed" : "Original"}</span>
                    <span className="rounded-full bg-black/[.05] px-2 py-0.5 text-[11px] text-muted">{t.category}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
