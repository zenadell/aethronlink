import "server-only";
import { db } from "./db";

/** Project albums (switch `albums`): one page per project, listing or product, hanging off a page photo. */
export { ALBUM_PHOTOS, ALBUM_VIDEO_SECONDS, ALBUM_VIDEO_BYTES } from "./album-limits";

export type AlbumItem = { id: string; kind: "photo" | "video" | "before" | "after"; caption: string; day: string; hasPoster: boolean };

/** Everything in one album, in order: dated stages by date, the rest in the order they were added. */
export async function loadAlbum(photoId: string): Promise<AlbumItem[]> {
  const rows = await db.albumMedia.findMany({
    where: { photoId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, kind: true, caption: true, day: true, poster: false, createdAt: true },
  });
  const posters = new Set((await db.albumMedia.findMany({ where: { photoId, kind: "video", NOT: { poster: null } }, select: { id: true } })).map((r) => r.id));
  return rows.map((r) => ({ id: r.id, kind: r.kind as AlbumItem["kind"], caption: r.caption, day: r.day, hasPoster: posters.has(r.id) }));
}

/** "2026-11-03" → "3 Nov 2026" (no time zones involved: the seller typed a day, not a moment). */
export function showDay(day: string) {
  const m = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${Number(m[3])} ${months[Number(m[2]) - 1] ?? ""} ${m[1]}`;
}

/** The parts of an album page, ready to draw. */
export function albumParts(items: AlbumItem[]) {
  const before = items.find((x) => x.kind === "before"), after = items.find((x) => x.kind === "after");
  const video = items.find((x) => x.kind === "video") ?? null;
  const diary = items.filter((x) => (x.kind === "photo" || x.kind === "video") && x.day).sort((a, b) => a.day.localeCompare(b.day));
  const photos = items.filter((x) => x.kind === "photo" && !x.day);
  return { slider: before && after ? { before, after } : null, video: video && !video.day ? video : null, diary, photos };
}
