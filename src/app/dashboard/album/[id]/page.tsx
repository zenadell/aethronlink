import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { featureFor } from "@/lib/features";
import { loadAlbum } from "@/lib/album";
import { parseTrade } from "@/lib/trade";
import { AlbumEditor } from "./editor";

export const metadata = { title: "Album · Knotfy" };

/** One project's album: about it, before/after, a short video, more photos, and dates for the Site Diary. */
export default async function AlbumPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!(await featureFor("albums", user))) notFound();
  const photo = await db.linkPhoto.findFirst({
    where: { id: (await params).id, kind: "photo", link: { userId: user.id } },
    select: { id: true, name: true, place: true, story: true, took: true, link: { select: { slug: true, trade: true, category: true } } },
  });
  if (!photo) notFound();
  const items = await loadAlbum(photo.id);
  const tr = parseTrade(photo.link.trade);
  const what = tr.on ? "project" : photo.link.category === "property" ? "listing" : photo.link.category === "shortlets" ? "apartment" : "product";
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link href="/dashboard/profile#photos" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.07)]"><span aria-hidden>←</span> Profile</Link>
        <a href={`/p/${photo.link.slug}/item/${photo.id}`} target="_blank" className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-[13px] font-medium text-white">See the page ↗</a>
      </div>
      <section className="flex items-center gap-4 rounded-[24px] bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/photo/${photo.id}`} alt="" className="h-[84px] w-[68px] shrink-0 rounded-[14px] object-cover" />
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold uppercase tracking-[.16em] text-muted">Album</p>
          <h1 className="truncate text-[21px] font-semibold tracking-[-0.02em] text-ink">{photo.name || `Untitled ${what}`}</h1>
          <p className="text-[13px] text-muted">{photo.place || "Add a name and location from Profile → Photos."}</p>
        </div>
      </section>
      <AlbumEditor photoId={photo.id} what={what} story={photo.story} took={photo.took} items={items} trade={tr.on} />
    </div>
  );
}
