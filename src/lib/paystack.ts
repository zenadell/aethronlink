import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { INTERVALS, TIERS, type Interval, type Tier } from "./plans";

const BASE = "https://api.paystack.co";
const key = () => process.env.PAYSTACK_SECRET_KEY ?? "";

export const paystackConfigured = () => key().startsWith("sk_");
/** Local-only stand-in checkout so the whole flow can be exercised without keys. Never in production. */
export const mockBilling = () => !paystackConfigured() && process.env.NODE_ENV !== "production";

/**
 * Where Paystack sends the buyer back after paying. Production: the real domain. Local development: the
 * address the browser is actually on, because test servers run on different ports (a fixed localhost:3000
 * sent buyers to a server that wasn't running and showed "not found").
 */
export async function billingCallbackUrl() {
  if (process.env.NODE_ENV !== "production") {
    const h = await headers();
    const host = h.get("host");
    if (host) return `${h.get("x-forwarded-proto") ?? "http"}://${host}/api/billing/callback`;
  }
  return `${process.env.NEXT_PUBLIC_APP_URL}/api/billing/callback`;
}

/** Paystack plan codes, one per tier and billing period, e.g. PAYSTACK_PLAN_PRO_MONTHLY. */
const planEnv = (t: Tier, i: Interval) => `PAYSTACK_PLAN_${t.toUpperCase()}_${i.toUpperCase()}`;
export const planCode = (t: Tier, i: Interval) => process.env[planEnv(t, i)] || null;
export function planForCode(code?: string | null): { tier: Tier; interval: Interval } | null {
  if (!code) return null;
  for (const t of TIERS) for (const i of INTERVALS) if (planCode(t, i) === code) return { tier: t, interval: i };
  return null;
}

async function ps<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(BASE + path, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status === false) throw new Error(`Paystack ${path}: ${json.message ?? res.status}`);
  return json.data as T;
}

export type Channel = "card" | "bank" | "ussd" | "bank_transfer";
export function initialize(p: { email: string; amount: number; reference: string; callbackUrl: string; plan?: string | null; metadata: Record<string, string>; channels?: Channel[] }) {
  return ps<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: { email: p.email, amount: p.amount, currency: "NGN", reference: p.reference, callback_url: p.callbackUrl, metadata: p.metadata, ...(p.plan ? { plan: p.plan } : {}), channels: p.channels ?? ["card", "bank", "ussd", "bank_transfer"] },
  });
}

export type PaystackTxn = {
  status: string; reference: string; amount: number; currency: string;
  customer: { customer_code: string; email: string };
  authorization?: { authorization_code: string; reusable: boolean; signature?: string; last4?: string; brand?: string; card_type?: string; channel?: string };
  metadata?: Record<string, string> | string | null;
  plan?: string | { plan_code?: string } | null;
};

export const verifyTransaction = (reference: string) => ps<PaystackTxn>(`/transaction/verify/${encodeURIComponent(reference)}`);
/** Give a payment back in full (used for the ₦50 card check). */
export const refund = (reference: string) => ps("/refund", { method: "POST", body: { transaction: reference } });
/** A subscription on a saved card whose first charge happens on `startDate` (the day the trial ends). */
export const createSubscription = (p: { customer: string; plan: string; authorization: string; startDate: Date }) =>
  ps<{ subscription_code: string; email_token: string }>("/subscription", { method: "POST", body: { customer: p.customer, plan: p.plan, authorization: p.authorization, start_date: p.startDate.toISOString() } });
export const disableSubscription = (code: string, token: string) => ps("/subscription/disable", { method: "POST", body: { code, token } });
export const manageLink = (code: string) => ps<{ link: string }>(`/subscription/${encodeURIComponent(code)}/manage/link`);

/** x-paystack-signature = hex HMAC-SHA512 of the raw body, keyed with the secret key. */
export function validSignature(raw: string, signature: string | null) {
  if (!signature || !paystackConfigured()) return false;
  const expected = createHmac("sha512", key()).update(raw).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
