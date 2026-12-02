"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { SOCIAL_KEYS, type SocialKey } from "@/lib/socials";

const toUrl = (v: string) => { const t = v.trim(); if (!t) return ""; const u = /^https?:\/\//i.test(t) ? t.replace(/^http:/i, "https:") : `https://${t}`; try { new URL(u); return u.slice(0, 300); } catch { return ""; } };

/** Saves Knotfy's WhatsApp channel/group and any number of socials. */
export async function saveCommunity(_: { ok?: string; error?: string } | undefined, fd: FormData): Promise<{ ok?: string; error?: string }> {
  const admin = await requireAdmin();
  const wa = toUrl(String(fd.get("whatsapp") ?? ""));
  if (wa && !/whatsapp\.com/i.test(wa)) return { error: "The WhatsApp box needs a whatsapp.com channel or group link." };
  let list: { p: SocialKey; url: string }[] = [];
  try { list = (JSON.parse(String(fd.get("socials") ?? "[]")) as { p: string; url: string }[]).filter((x) => SOCIAL_KEYS.includes(x.p as SocialKey)).map((x) => ({ p: x.p as SocialKey, url: toUrl(x.url) })).filter((x) => x.url).slice(0, 12); } catch {}
  const put = (key: string, value: string) => value ? db.setting.upsert({ where: { key }, create: { key, value }, update: { value } }) : db.setting.deleteMany({ where: { key } });
  await put("community:whatsapp", wa);
  await put("community:socials", JSON.stringify(list));
  await audit(admin.id, "community.save", null, `${wa ? "WhatsApp + " : ""}${list.map((x) => x.p).join(", ")}`);
  revalidatePath("/admin/community");
  revalidatePath("/dashboard", "layout");
  return { ok: `Saved ✓  ${wa ? (/chat\.whatsapp\.com/i.test(wa) ? "WhatsApp group" : "WhatsApp channel") : "No WhatsApp link"} and ${list.length} social${list.length === 1 ? "" : "s"}. Sellers will see them in the pop-up and the invite email.` };
}
