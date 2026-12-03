/** Pure helpers for matching a forwarded call to a seller (no database; safe to test on their own). */

/** The last 10 digits: "+2348031234567", "08031234567" and "2348031234567" all match. */
export function phoneKey(n: string) {
  const d = n.replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : "";
}

/** Phone numbers inside SIP header values: <sip:+2348031234567@host>, tel:0803…, "08031234567"@… */
export function numbersIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/(?:sip:|tel:|<|"|^|[\s,;])\+?(\d[\d\-.]{8,16}\d)/g)) {
    const k = phoneKey(m[1]);
    if (k && !out.includes(k)) out.push(k);
  }
  return out;
}

/** From the SIP participant's attributes: who called, which Knotfy line they reached, and every number the call was forwarded from. */
export function readSip(attrs: Record<string, string>) {
  const caller = attrs["sip.phoneNumber"] ?? "";
  const line = attrs["sip.trunkPhoneNumber"] ?? "";
  const lineKey = phoneKey(line);
  const callerKey = phoneKey(caller);
  const forwarded: string[] = [];
  for (const [k, v] of Object.entries(attrs)) {
    const key = k.toLowerCase();
    // Only the headers that carry "where this call was first going": Diversion, History-Info and friends.
    if (!/diversion|history-info|redirect|original-?called|p-called-party/.test(key)) continue;
    for (const n of numbersIn(v)) if (n !== lineKey && n !== callerKey && !forwarded.includes(n)) forwarded.push(n);
  }
  return { caller, line, forwarded };
}
