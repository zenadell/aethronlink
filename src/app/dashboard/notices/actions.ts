"use server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** Marks an in-app notice as seen (it shows once). */
export async function markNoticeRead(id: string) {
  const user = await requireUser();
  await db.userNotice.updateMany({ where: { id: String(id), userId: user.id }, data: { readAt: new Date() } });
}
