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

/** Connect Knotfy's Instagram business account (Meta Graph API) so Instagram links confirm themselves. */
export async function saveInstagramConnection(fd: FormData) {
  const admin = await requireAdmin();
  const { igLookup, saveIgConfig } = await import("@/lib/instagram-lookup");
  const igId = String(fd.get("igId") ?? "").trim(), token = String(fd.get("token") ?? "").trim();
  const { redirect } = await import("next/navigation");
  if (!/^\d{5,25}$/.test(igId) || token.length < 20) redirect("/admin/socials?ig=" + encodeURIComponent("Paste the Instagram account ID (numbers only) and the access token."));
  // Prove it works before saving: look up Instagram's own account.
  const r = await igLookup("instagram", { igId, token });
  if (r.status !== "found") redirect("/admin/socials?ig=" + encodeURIComponent(r.status === "auth" || r.status === "error" ? `Not saved. Instagram said: ${r.message}` : "Not saved. The connection didn't work (check the account ID and that the token has instagram_basic)."));
  await saveIgConfig(igId, token);
  await audit(admin.id, "instagram.connected", null, igId);
  redirect("/admin/socials?ig=" + encodeURIComponent("Connected. Instagram links that are business or creator accounts now confirm themselves."));
}

export async function disconnectInstagram() {
  const admin = await requireAdmin();
  const { forgetIgConfig } = await import("@/lib/instagram-lookup");
  await forgetIgConfig();
  await audit(admin.id, "instagram.disconnected", null, "");
  revalidatePath("/admin/socials");
}

/** Run the daily Instagram confirmation now. */
export async function confirmInstagramNow() {
  await requireAdmin();
  const { confirmInstagramLinks } = await import("@/lib/instagram-lookup");
  const r = await confirmInstagramLinks(60);
  const { redirect } = await import("next/navigation");
  redirect("/admin/socials?ig=" + encodeURIComponent("off" in r ? "Connect Instagram first." : r.authProblem ? `Instagram connection needs renewing: ${r.authProblem}` : `Checked ${r.checked} Instagram link${r.checked === 1 ? "" : "s"}; ${r.confirmed} confirmed by Instagram.`));
}
