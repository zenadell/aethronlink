import Link from "next/link";
import { db } from "@/lib/db";
import { CATEGORIES } from "@/lib/posters/schema";
import { parseTags } from "@/lib/posters/library";
import { LibraryImporter } from "@/components/posters/library-importer";
import { labelPending, removeFromLibrary } from "./actions";

export const dynamic = "force-dynamic";
// Imports download, resize and label each design; a big batch runs many of these.
export const maxDuration = 300;
export const metadata = { title: "Poster library · Admin" };

const PAGE = 60;

export default async function LibraryAdmin({ searchParams }: { searchParams: Promise<{ cat?: string; page?: string }> }) {
  const sp = await searchParams;
  const cat = (CATEGORIES as readonly string[]).includes(sp.cat ?? "") ? sp.cat! : null;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = { status: "library", ...(cat ? { category: cat } : {}) };
  const [rows, total, all, unlabelled, byCat, fromPins] = await Promise.all([
    db.posterTemplate.findMany({ where, select: { id: true, name: true, category: true, tags: true, origin: true, sourceUrl: true, uses: true }, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
    db.posterTemplate.count({ where }),
    db.posterTemplate.count({ where: { status: "library" } }),
    db.posterTemplate.count({ where: { status: "library", tags: "" } }),
    db.posterTemplate.groupBy({ by: ["category"], where: { status: "library" }, _count: true }),
    db.posterTemplate.count({ where: { status: "library", origin: "pinterest" } }),
  ]);
  const counts = Object.fromEntries(byCat.map((c) => [c.category, c._count]));
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (o: { cat?: string | null; page?: number }) => {
    const q = new URLSearchParams();
    const c = o.cat === undefined ? cat : o.cat;
    if (c) q.set("cat", c);
    if (o.page && o.page > 1) q.set("page", String(o.page));
    return `/admin/posters/library${q.size ? `?${q}` : ""}`;
  };

  return (
    <div className="space-y-5">
      <div>
        <Link href="/admin/posters" className="text-[14px] text-muted">← Poster templates</Link>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Poster library</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Import designs in bulk. Each one is checked for duplicates and labelled by AI (category, occasion, style, colours), then it goes straight into the library. Sellers get the 3 best matches for free and can browse everything; the AI only remakes a design when a seller picks it (2 credits).</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([["In the library", all], ["From Pinterest", fromPins], ["Uploaded", all - fromPins], ["Waiting for labels", unlabelled]] as [string, number][]).map(([k, v]) => (
          <div key={k} className="glass-card rounded-[22px] p-4"><p className="text-[12.5px] text-muted">{k}</p><p className="mt-1 text-[24px] font-semibold tracking-[-0.02em]">{v.toLocaleString("en")}</p></div>
        ))}
      </div>

      <LibraryImporter />

      {unlabelled > 0 && (
        <form action={async () => { "use server"; await labelPending(); }} className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-[22px] p-4">
          <p className="text-[13.5px] text-ink-2">{unlabelled} designs were imported while the AI was unavailable, so sellers can&apos;t find them yet.</p>
          <button className="h-10 rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white">Label 10 now</button>
        </form>
      )}

      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap gap-2">
          <Link href={href({ cat: null })} className={`rounded-full px-3.5 py-1.5 text-[13px] ${!cat ? "bg-ink font-medium text-white" : "bg-black/[.05] text-ink-2"}`}>All · {all}</Link>
          {CATEGORIES.filter((c) => counts[c]).map((c) => (
            <Link key={c} href={href({ cat: c })} className={`rounded-full px-3.5 py-1.5 text-[13px] capitalize ${cat === c ? "bg-ink font-medium text-white" : "bg-black/[.05] text-ink-2"}`}>{c} · {counts[c]}</Link>
          ))}
        </div>
        {rows.length ? (
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {rows.map((r) => {
              const t = parseTags(r.tags);
              return (
                <li key={r.id} className="group overflow-hidden rounded-[18px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/poster/thumb/${r.id}`} alt={r.name} loading="lazy" className="aspect-[4/5] w-full bg-[#f4f4f1] object-cover" />
                  <div className="p-2.5">
                    <p className="truncate text-[12.5px] font-medium">{r.name}</p>
                    <p className="truncate text-[11.5px] capitalize text-muted">{r.category}{t.occasions[0] ? ` · ${t.occasions[0].replace(/_/g, " ")}` : ""}{r.uses ? ` · used ${r.uses}×` : ""}</p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      {r.sourceUrl ? <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="text-[11.5px] text-muted underline">{r.origin === "pinterest" ? "Pin" : "Source"}</a> : <span className="text-[11.5px] text-faint">Upload</span>}
                      <form action={async () => { "use server"; await removeFromLibrary(r.id); }}>
                        <button className="text-[11.5px] font-medium text-danger">Remove</button>
                      </form>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <p className="mt-6 text-center text-[14px] text-muted">Nothing here yet. Drop some posters above or import a Pinterest board.</p>}
        {pages > 1 && (
          <div className="mt-5 flex items-center justify-center gap-3 text-[13px]">
            {page > 1 && <Link href={href({ page: page - 1 })} className="rounded-full bg-black/[.05] px-4 py-2 font-medium">← Newer</Link>}
            <span className="text-muted">Page {page} of {pages}</span>
            {page < pages && <Link href={href({ page: page + 1 })} className="rounded-full bg-black/[.05] px-4 py-2 font-medium">Older →</Link>}
          </div>
        )}
      </section>
    </div>
  );
}
