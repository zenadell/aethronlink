import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

export function normalizePhone(input: string, country: string = "NG"): string | null {
  const p = parsePhoneNumberFromString(input.trim(), country as CountryCode);
  if (!p || !p.isValid()) return null;
  return p.number; // E.164
}

/** The country a number belongs to ("NG", "GB", "US"...), or null if it can't be told. */
export function phoneCountry(e164: string | null | undefined): string | null {
  if (!e164) return null;
  return parsePhoneNumberFromString(e164)?.country ?? null;
}

export function formatPhone(e164: string): string {
  const p = parsePhoneNumberFromString(e164);
  return p ? p.formatInternational() : e164;
}

/**
 * Who a WhatsApp number belongs to on Knotfy. One number = one account: a number already on another
 * account's link (main or backup), or one that started another account's trial, can't be reused.
 * Returns "mine" with the seller's own link name, "other" (never says which account), or null if free.
 */
export async function phoneOwner(phone: string, userId: string): Promise<{ owner: "mine"; slug: string } | { owner: "other" } | null> {
  const { db } = await import("./db");
  const links = await db.link.findMany({ where: { OR: [{ primaryPhone: phone }, { backupPhone: phone }] }, select: { userId: true, slug: true }, take: 5 });
  if (links.some((l) => l.userId !== userId)) return { owner: "other" };
  const claim = await db.trialClaim.findUnique({ where: { phone }, select: { userId: true } });
  if (claim && claim.userId !== userId) return { owner: "other" };
  return links.length ? { owner: "mine", slug: links[0].slug } : null;
}
export const PHONE_TAKEN = "This WhatsApp number is already on another Knotfy account. Sign in to that account, or use a different number.";
