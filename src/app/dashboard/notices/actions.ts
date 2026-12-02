"use server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** Marks an in-app notice as seen (it shows once). */
export async function markNoticeRead(id: string) {
  const user = await requireUser();
  const n = await db.userNotice.findFirst({ where: { id: String(id), userId: user.id }, select: { title: true } });
  if (!n) return;
  // Seeing one plan-gift notice clears any older ones too, so they don't pop up one after another.
  const gift = n.title.startsWith("You can try ");
  await db.userNotice.updateMany({ where: { userId: user.id, readAt: null, ...(gift ? { title: { startsWith: "You can try " } } : { id: String(id) }) }, data: { readAt: new Date() } });
}
