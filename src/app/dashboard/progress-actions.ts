"use server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** A seller opened a next-step email's button: remember it, so the same step doesn't also pop up. */
export async function recordNudgeClick(step: string) {
  const user = await requireUser();
  const k = step.replace(/[^a-z]/g, "").slice(0, 20);
  if (!k) return;
  const key = `nudgeclick:${user.id}:${k}`;
  await db.setting.upsert({ where: { key }, create: { key, value: new Date().toISOString() }, update: { value: new Date().toISOString() } }).catch(() => null);
}
