import "server-only";
import * as z from "zod/v4";
import { askJSON } from "./ai";
import { extractRef } from "./ref";

/** What we pull out of a pasted chat, a bank / POS alert, or a screenshot of either. */
export type Captured = {
  amount: number | null; // major units (naira, not kobo)
  ref: string | null;
  customerName: string;
  customerPhone: string;
  items: string;
  area: string;
  kind: "payment" | "order" | "chat" | "unknown";
  confidence: "high" | "medium" | "low";
  summary: string;
  by: "ai" | "rules";
};

const Schema = z.object({
  kind: z.enum(["payment", "order", "chat", "unknown"]).describe("payment = bank/POS/transfer alert or receipt; order = buyer confirming what they want; chat = general conversation"),
  amount: z.number().nullable().describe("Amount the buyer paid or agreed to pay, in major currency units (e.g. 25000 for ₦25,000). Never an account balance or fee. null if not stated."),
  ref: z.string().nullable().describe("A tracking code like IG-K7Q2 or ST-M4XP if present, else null"),
  customer_name: z.string().describe("Buyer or sender name, '' if unknown"),
  customer_phone: z.string().describe("Buyer phone number as written, '' if unknown"),
  items: z.string().describe("What was bought, short, e.g. '2 brown totes'. '' if unknown"),
  area: z.string().describe("Delivery area or city if mentioned, else ''"),
  confidence: z.enum(["high", "medium", "low"]),
  summary: z.string().describe("One short line for the seller, e.g. 'Tolu paid ₦25,000 for 2 totes by transfer'"),
});

const SYSTEM = `You read what a WhatsApp seller pastes or screenshots after a sale: a buyer chat, a bank transfer alert (OPay, Moniepoint, PalmPay, Kuda, GTBank, Access, etc.), a POS receipt or an order summary.
Extract the sale. Rules:
- The amount is what the BUYER paid for goods. Ignore balances ("Bal", "Avail"), fees, charges and the seller's own account numbers.
- If several prices appear in a chat, use the final agreed total.
- "25k" means 25000. "1.2m" means 1200000.
- Copy any tracking ref like IG-K7Q2 exactly.
- A phone number is the buyer's mobile number (Nigeria: 11 digits starting 070/080/081/090/091, or +234). A 10-digit bank account number is NOT a phone number.
- Write names in normal case ("Adaeze Okonkwo"), even if the alert shows capitals.
- Never guess a name, phone or amount that is not visible. Use '' or null instead, and lower the confidence.`;

const title = (n: string) => n.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

export async function captureSale(input: { text: string; image?: string; currency: string }): Promise<Captured | null> {
  const text = input.text.trim().slice(0, 6000);
  const out = await askJSON(Schema, SYSTEM, {
    text: `Currency: ${input.currency}\n\n${text ? `Pasted text:\n${text}` : "Read the screenshot."}`,
    images: input.image ? [input.image] : [],
  }, { effort: "low", maxTokens: 2000, name: "sale" });
  if (!out) return null;
  const ref = extractRef(out.ref ?? "") ?? extractRef(text);
  return {
    amount: out.amount && out.amount > 0 ? Math.round(out.amount * 100) / 100 : null,
    ref,
    customerName: (/^[^a-z]+$/.test(out.customer_name) ? title(out.customer_name) : out.customer_name).trim().slice(0, 60),
    customerPhone: out.customer_phone.trim().slice(0, 24),
    items: out.items.trim().slice(0, 120),
    area: out.area.trim().slice(0, 60),
    kind: out.kind,
    confidence: out.confidence,
    summary: out.summary.trim().slice(0, 160),
    by: "ai",
  };
}

/* ── Rules fallback (no key, or AI unavailable). Handles the common cases well. ── */
const AMOUNT_TAGGED = /(?:₦|NGN|N(?=\s?\d)|amount[:\s]*|amt[:\s]*|total[:\s]*|paid[:\s]*)\s?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s?(k|m)?\b/gi;
const AMOUNT_K = /\b(\d+(?:\.\d+)?)\s?(k|m)\b/i;
const PHONE = /(?:\+?234|0)[789][01]\d[\s-]?\d{3}[\s-]?\d{4}/;
const NAME = /(?:[Ss]ender|SENDER|[Ff]rom|FROM|[Nn]ame|NAME|[Dd]epositor|DEPOSITOR)[:\s-]+([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){0,2})/;

export function captureByRules(text: string): Captured {
  const t = text.trim();
  let amount: number | null = null;
  for (const m of t.matchAll(AMOUNT_TAGGED)) {
    const before = t.slice(Math.max(0, (m.index ?? 0) - 12), m.index).toLowerCase();
    if (/bal|avail|fee|charge/.test(before)) continue;
    let v = parseFloat(m[1].replace(/,/g, ""));
    if (m[2]?.toLowerCase() === "k") v *= 1e3;
    if (m[2]?.toLowerCase() === "m") v *= 1e6;
    if (v > 0) { amount = v; break; }
  }
  if (amount === null) {
    const k = t.match(AMOUNT_K);
    if (k) amount = parseFloat(k[1]) * (k[2].toLowerCase() === "k" ? 1e3 : 1e6);
  }
  const phone = t.match(PHONE)?.[0].replace(/[\s-]/g, "") ?? "";
  const name = title(t.match(NAME)?.[1]?.replace(/\s+(BAL|AMT|REF|DESC|ON)$/i, "") ?? "");
  const kind: Captured["kind"] = /credit|transfer|alert|receipt|txn|transaction/i.test(t) ? "payment" : amount ? "order" : "chat";
  const ref = extractRef(t);
  const found = [amount ? "amount" : "", ref ? "ref" : "", name ? "name" : ""].filter(Boolean).length;
  return {
    amount, ref, customerName: name, customerPhone: phone, items: "", area: "", kind,
    confidence: found >= 2 ? "medium" : "low",
    summary: amount ? `Found ${amount.toLocaleString("en")}${ref ? ` · ${ref}` : ""}${name ? ` · ${name}` : ""}` : ref ? `Found ${ref}` : "Couldn't find an amount. Type it in below.",
    by: "rules",
  };
}
