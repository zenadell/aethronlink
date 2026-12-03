"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { tellBrokenSocial, tellOnGoogle } from "@/lib/seller-alerts";
import { PLATFORMS, type SocialKey } from "@/lib/socials";

/** Admin → Google: the page shows up on Google; tell the seller exactly what to search. */
export async function tellLiveOnGoogle(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id")), q = String(fd.get("q") ?? "");
  const r = await tellOnGoogle(id, q);
  if (r.ok) await audit(admin.id, "google.live_told", null, `${id} · ${q}`);
  revalidatePath("/admin/google");
}

/** Admin → user: one of their social links leads nowhere; tell them (pop-up + email) with a button to fix it. */
export async function flagBrokenSocial(fd: FormData) {
  const admin = await requireAdmin();
  const linkId = String(fd.get("linkId")), p = String(fd.get("p")) as SocialKey, h = String(fd.get("h") ?? ""), userId = String(fd.get("userId"));
  if (!(p in PLATFORMS) || !h) return;
  const r = await tellBrokenSocial(linkId, p, h, "checked");
  if (r.ok) await audit(admin.id, "social.broken_told", userId, `${p}:${h}`);
  revalidatePath(`/admin/users/${userId}`);
}
