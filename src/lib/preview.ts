import "server-only";
import { db } from "./db";

/**
 * What a shared link looks like: the seller's own images, newest first.
 * - logo: an uploaded logo, else the account's Google photo, else none (an initial is drawn)
 * - cover: the first profile photo
 * `v` changes whenever any of these change, so WhatsApp and others fetch the new card.
 */
export async function previewAssets(linkId: string) {
  const [photos, link] = await Promise.all([
    db.linkPhoto.findMany({ where: { linkId }, select: { id: true, kind: true }, orderBy: { position: "asc" } }),
    db.link.findUnique({ where: { id: linkId }, select: { previewAt: true, updatedAt: true, user: { select: { avatarUrl: true } } } }),
  ]);
  const logoId = photos.find((p) => p.kind === "logo")?.id ?? null;
  const coverId = photos.find((p) => p.kind === "photo")?.id ?? null;
  const avatar = link?.user.avatarUrl ?? null;
  const stamp = (link?.previewAt ?? link?.updatedAt ?? new Date(0)).getTime().toString(36);
  const v = ["c2", stamp, logoId?.slice(-6), coverId?.slice(-6), logoId ? "" : avatar ? "a" : ""].filter(Boolean).join("-");
  return { logoId, coverId, avatar, v };
}

/** Absolute URL of the small square icon a chat app shows beside the preview. */
export function iconUrl(origin: string, a: { logoId: string | null; avatar: string | null }) {
  return a.logoId ? `${origin}/api/photo/${a.logoId}` : a.avatar ?? null;
}
