"use server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** The seller opened Knotfy from their home screen (or installed it): remember it, once. */
export async function markInstalled(how: string) {
  const user = await requireUser();
  const key = `pwa:${user.id}`;
  if (await db.setting.findUnique({ where: { key } })) return;
  await db.setting.create({ data: { key, value: JSON.stringify({ at: new Date().toISOString(), how: how.slice(0, 20) }) } });
}
