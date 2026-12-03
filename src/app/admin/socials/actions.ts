"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { tellBrokenSocial } from "@/lib/seller-alerts";
import { PLATFORMS, type SocialKey } from "@/lib/socials";

/** The team opened the link and it's the seller's real account: mark it confirmed (same list as the seller's own "Check it opens"). */
export async function markSocialFine(fd: FormData) {
  const admin = await requireAdmin();
  const linkId = String(fd.get("linkId")), p = String(fd.get("p")), h = String(fd.get("h") ?? "");
  if (!(p in PLATFORMS) || !h) return;
  const key = `socialok:${linkId}`;
  const cur = await db.setting.findUnique({ where: { key } });
  let list: string[] = [];
  try { list = cur ? JSON.parse(cur.value) : []; } catch {}
  if (!list.includes(`${p}:${h}`)) list = [...list, `${p}:${h}`].slice(-20);
  await db.setting.upsert({ where: { key }, create: { key, value: JSON.stringify(list) }, update: { value: JSON.stringify(list) } });
  await audit(admin.id, "social.fine", null, `${linkId} ${p}:${h}`);
  revalidatePath("/admin/socials");
}

export async function markSocialBroken(fd: FormData) {
  const admin = await requireAdmin();
  const linkId = String(fd.get("linkId")), p = String(fd.get("p")) as SocialKey, h = String(fd.get("h") ?? "");
  if (!(p in PLATFORMS) || !h) return;
  const r = await tellBrokenSocial(linkId, p, h, "checked");
  if (r.ok) await audit(admin.id, "social.broken_told", null, `${linkId} ${p}:${h}`);
  revalidatePath("/admin/socials");
}
