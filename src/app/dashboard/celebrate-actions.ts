"use server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** The celebration has been shown: don't show it again. */
export async function clearCelebration() {
  const user = await requireUser();
  await db.setting.deleteMany({ where: { key: `celebrate:${user.id}` } });
}
