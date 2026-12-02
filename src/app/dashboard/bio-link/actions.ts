"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** "I've added it": the seller put their Knotfy link in their bio. */
export async function markBioLink() {
  const user = await requireUser();
  const link = await db.link.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (link) {
    const key = `biolink:${link.id}`;
    await db.setting.upsert({ where: { key }, create: { key, value: new Date().toISOString() }, update: { value: new Date().toISOString() } }).catch(() => null);
  }
  redirect("/dashboard?bio=done");
}
