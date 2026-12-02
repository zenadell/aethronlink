"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { COMMUNITY } from "@/lib/community";

export async function saveCommunity(fd: FormData) {
  const admin = await requireAdmin();
  for (const c of COMMUNITY) {
    const v = String(fd.get(c.key) ?? "").trim();
    const key = `community:${c.key}`;
    if (!v) { await db.setting.deleteMany({ where: { key } }); continue; }
    const url = /^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : `https://${v}`;
    await db.setting.upsert({ where: { key }, create: { key, value: url.slice(0, 300) }, update: { value: url.slice(0, 300) } });
  }
  await audit(admin.id, "community.save", null, "");
  revalidatePath("/admin/community");
  revalidatePath("/dashboard", "layout");
}
