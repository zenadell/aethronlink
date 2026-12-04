"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { setFeature, type Feature } from "@/lib/features";
import { REF_TIERS, cleanRules, money, referralRules, saveReferralRules } from "@/lib/referrals";
import { redirect } from "next/navigation";

/** Referrals (v1) and the Shop button (v2) can each be switched on or off here. */
export async function setReferralFeature(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const f = String(fd.get("feature")) as Feature;
  if (f !== "referrals" && f !== "shop") return;
  const on = fd.get("on") === "1";
  await setFeature(f, on);
  await audit(admin.id, on ? "feature.on" : "feature.off", f, f);
  revalidatePath("/admin/referrals"); revalidatePath("/dashboard", "layout");
}

/** After sending the money by bank transfer: mark the payout paid (or decline it, which frees the rewards again). */
export async function settlePayout(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id")), paid = fd.get("paid") === "1";
  const note = String(fd.get("note") ?? "").slice(0, 200);
  const p = await db.referralPayout.findUnique({ where: { id } });
  if (!p || p.status !== "requested") return;
  await db.$transaction([
    db.referralPayout.update({ where: { id }, data: { status: paid ? "paid" : "rejected", note, paidAt: paid ? new Date() : null } }),
    db.referralReward.updateMany({ where: { payoutId: id }, data: paid ? { status: "paid" } : { status: "available", payoutId: null } }),
  ]);
  await audit(admin.id, paid ? "referral.paid" : "referral.declined", id, `${p.amount} ${p.currency}`);
  revalidatePath("/admin/referrals");
}

/** Cancel a reward (refund, fake account, self-referral). */
export async function voidReward(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  await db.referralReward.updateMany({ where: { id, status: { in: ["pending", "available"] } }, data: { status: "void", note: "Cancelled by admin" } });
  await audit(admin.id, "referral.void", id, "");
  revalidatePath("/admin/referrals");
}

/** The reward per plan, how long it's held and the smallest naira payout. Typed in naira; stored in kobo. Applies to payments from now on. */
export async function setReferralRules(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const naira = (k: string) => Math.round(Number(String(fd.get(k) ?? "").replace(/[^\d.]/g, "")) * 100);
  const before = await referralRules();
  const next = cleanRules({
    reward: Object.fromEntries(REF_TIERS.map((t) => [t, naira(`reward_${t}`)])),
    holdDays: Number(fd.get("holdDays")),
    minNgn: naira("minNgn"),
  });
  await saveReferralRules(next);
  const show = (r: typeof next) => `${REF_TIERS.map((t) => money(r.reward[t], "NGN")).join(" / ")}, hold ${r.holdDays}d, min ${money(r.minNgn, "NGN")}`;
  await audit(admin.id, "referral.rules", "referral:rules", `${show(before)} → ${show(next)}`);
  revalidatePath("/admin/referrals"); revalidatePath("/dashboard", "layout");
  redirect("/admin/referrals?saved=1");
}
