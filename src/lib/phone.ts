import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

export function normalizePhone(input: string, country: string = "NG"): string | null {
  const p = parsePhoneNumberFromString(input.trim(), country as CountryCode);
  if (!p || !p.isValid()) return null;
  return p.number; // E.164
}

export function formatPhone(e164: string): string {
  const p = parsePhoneNumberFromString(e164);
  return p ? p.formatInternational() : e164;
}
