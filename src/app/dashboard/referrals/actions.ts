"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { minPayout, money, referralRules, releaseHeld } from "@/lib/referrals";

const clip = (v: FormDataEntryValue | null, n: number) => String(v ?? "").trim().slice(0, n);

/** Where the seller wants their referral earnings sent. Any country: bank, account, name, plus a free note (IBAN, mobile money…). */
export async function savePayoutDetails(fd: FormData) {
  const user = await requireUser();
  const d = { bank: clip(fd.get("bank"), 80), account: clip(fd.get("account"), 40), name: clip(fd.get("name"), 80), note: clip(fd.get("note"), 200) };
  if (!d.bank || !d.account || !d.name) return { ok: false as const, error: "Add your bank, account number and account name." };
  await db.user.update({ where: { id: user.id }, data: { payoutDetails: JSON.stringify(d) } });
  revalidatePath("/dashboard/referrals");
  return { ok: true as const };
}

/** Ask for everything available in one currency. The founder sends it by transfer and marks it paid. */
export async function requestPayout(currency: string) {
  const user = await requireUser();
  if (!user.payoutDetails) return { ok: false as const, error: "Add where to send your money first." };
  await releaseHeld(user.id);
  const ready = await db.referralReward.findMany({ where: { referrerId: user.id, status: "available", currency } });
  const total = ready.reduce((n, r) => n + r.amount, 0);
  const min = minPayout(currency, await referralRules());
  if (total < min) return { ok: false as const, error: `You can ask once you have ${money(min, currency)} ready.` };
  await db.$transaction(async (tx) => {
    const p = await tx.referralPayout.create({ data: { userId: user.id, amount: total, currency, details: user.payoutDetails } });
    await tx.referralReward.updateMany({ where: { id: { in: ready.map((r) => r.id) }, status: "available" }, data: { status: "requested", payoutId: p.id } });
  });
  await db.sysLog.create({ data: { level: "info", area: "referrals", message: `Payout asked: ${money(total, currency)} by ${user.email}` } }).catch(() => {});
  revalidatePath("/dashboard/referrals");
  return { ok: true as const };
}
