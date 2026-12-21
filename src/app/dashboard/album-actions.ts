"use server";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { featureFor } from "@/lib/features";
import { ALBUM_PHOTOS, ALBUM_VIDEO_BYTES } from "@/lib/album-limits";

type R = { ok: true; id?: string } | { ok: false; error: string };
const JPEG = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;
const KINDS = ["photo", "before", "after"] as const;
const text = (v: FormDataEntryValue | null, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const day = (v: FormDataEntryValue | null) => { const s = String(v ?? ""); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : ""; };

/** The seller's own page photo that the album hangs off, or null. */
async function ownPhoto(photoId: string) {
  const user = await requireUser();
  if (!(await featureFor("albums", user))) return null;
  const photo = await db.linkPhoto.findFirst({ where: { id: photoId, kind: "photo", link: { userId: user.id } }, select: { id: true, link: { select: { slug: true } } } });
  return photo ? { photo, user } : null;
}

function refresh(photoId: string, slug: string) {
  revalidatePath(`/dashboard/album/${photoId}`);
  revalidatePath(`/p/${slug}`, "layout");
}

async function nextPosition(photoId: string) {
  const last = await db.albumMedia.findFirst({ where: { photoId }, orderBy: { position: "desc" }, select: { position: true } });
  return (last?.position ?? -1) + 1;
}

/** A photo for the album, or the before / after picture (one of each; a new one replaces the old). */
export async function addAlbumPhoto(fd: FormData): Promise<R> {
  const own = await ownPhoto(String(fd.get("photoId")));
  if (!own) return { ok: false, error: "This album isn't available." };
  const k = String(fd.get("kind"));
  const kind = (KINDS as readonly string[]).includes(k) ? (k as (typeof KINDS)[number]) : "photo";
  const m = String(fd.get("image") ?? "").match(JPEG);
  if (!m) return { ok: false, error: "That image couldn't be read. Try a JPG or PNG photo." };
  const bytes = Buffer.from(m[1], "base64");
  if (bytes.length > 700_000) return { ok: false, error: "That photo is too large. Try a smaller one." };
  const photoId = own.photo.id;
  if (kind === "photo" && (await db.albumMedia.count({ where: { photoId, kind: "photo" } })) >= ALBUM_PHOTOS)
    return { ok: false, error: `An album holds ${ALBUM_PHOTOS} photos. Remove one to add another.` };
  if (kind !== "photo") await db.albumMedia.deleteMany({ where: { photoId, kind } });
  const made = await db.albumMedia.create({ data: { photoId, kind, data: new Uint8Array(bytes), caption: text(fd.get("caption"), 140), day: day(fd.get("day")), position: await nextPosition(photoId) }, select: { id: true } });
  refresh(photoId, own.photo.link.slug);
  return { ok: true, id: made.id };
}

/** The album's one video: the small silent clip made in the browser, its first frame, and a few stills for the safety check. */
export async function addAlbumVideo(fd: FormData): Promise<R> {
  const own = await ownPhoto(String(fd.get("photoId")));
  if (!own) return { ok: false, error: "This album isn't available." };
  const still = String(fd.get("poster") ?? "").match(JPEG);
  const file = fd.get("video");
  if (!still || !(file instanceof Blob)) return { ok: false, error: "That video couldn't be read. Try another one." };
  const poster = Buffer.from(still[1], "base64");
  if (file.size > ALBUM_VIDEO_BYTES || poster.length > 700_000) return { ok: false, error: "That video is too large. Try a shorter one." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mp4 = Buffer.from(bytes.subarray(4, 8)).toString("latin1") === "ftyp";
  const webm = bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (!mp4 && !webm) return { ok: false, error: "That video couldn't be read. Try another one." };
  const { checkStills, watchAlbumClip } = await import("@/lib/clip-check");
  const bad = await checkStills(poster, fd.getAll("frame").map(String), own.photo.link.slug);
  if (bad) return { ok: false, error: bad };
  const photoId = own.photo.id;
  const [, made] = await db.$transaction([
    db.albumMedia.deleteMany({ where: { photoId, kind: "video" } }),
    db.albumMedia.create({ data: { photoId, kind: "video", data: bytes, poster: new Uint8Array(poster), caption: text(fd.get("caption"), 140), day: day(fd.get("day")), position: await nextPosition(photoId) }, select: { id: true } }),
  ]);
  refresh(photoId, own.photo.link.slug);
  after(() => watchAlbumClip(made.id));
  return { ok: true, id: made.id };
}

/** A caption and a date (the date puts it in the Site Diary). */
export async function editAlbumItem(fd: FormData): Promise<R> {
  const user = await requireUser();
  const m = await db.albumMedia.findFirst({ where: { id: String(fd.get("id")), photo: { link: { userId: user.id } } }, select: { id: true, photoId: true, photo: { select: { link: { select: { slug: true } } } } } });
  if (!m) return { ok: false, error: "That picture is gone." };
  await db.albumMedia.update({ where: { id: m.id }, data: { caption: text(fd.get("caption"), 140), day: day(fd.get("day")) } });
  refresh(m.photoId, m.photo.link.slug);
  return { ok: true };
}

export async function removeAlbumItem(fd: FormData): Promise<R> {
  const user = await requireUser();
  const m = await db.albumMedia.findFirst({ where: { id: String(fd.get("id")), photo: { link: { userId: user.id } } }, select: { id: true, photoId: true, photo: { select: { link: { select: { slug: true } } } } } });
  if (!m) return { ok: true };
  await db.albumMedia.delete({ where: { id: m.id } });
  refresh(m.photoId, m.photo.link.slug);
  return { ok: true };
}

/** The project's few lines and how long it took. */
export async function saveProject(fd: FormData): Promise<R> {
  const own = await ownPhoto(String(fd.get("photoId")));
  if (!own) return { ok: false, error: "This album isn't available." };
  await db.linkPhoto.update({ where: { id: own.photo.id }, data: { story: String(fd.get("story") ?? "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 600), took: text(fd.get("took"), 40) } });
  refresh(own.photo.id, own.photo.link.slug);
  return { ok: true };
}
