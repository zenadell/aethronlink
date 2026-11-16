import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Interval } from "./plans";

const BASE = "https://api.paystack.co";
const key = () => process.env.PAYSTACK_SECRET_KEY ?? "";

export const paystackConfigured = () => key().startsWith("sk_");
/** Local-only stand-in checkout so the whole flow can be exercised without keys. Never in production. */
export const mockBilling = () => !paystackConfigured() && process.env.NODE_ENV !== "production";

const PLAN_ENV: Record<Interval, string> = { weekly: "PAYSTACK_PLAN_WEEKLY", monthly: "PAYSTACK_PLAN_MONTHLY", annually: "PAYSTACK_PLAN_ANNUALLY" };
export const planCode = (i: Interval) => process.env[PLAN_ENV[i]] || null;
export function intervalForPlan(code?: string | null): Interval | null {
  if (!code) return null;
  return (Object.keys(PLAN_ENV) as Interval[]).find((i) => planCode(i) === code) ?? null;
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

export function initialize(p: { email: string; amount: number; reference: string; callbackUrl: string; plan?: string | null; metadata: Record<string, string> }) {
  return ps<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: { email: p.email, amount: p.amount, currency: "NGN", reference: p.reference, callback_url: p.callbackUrl, metadata: p.metadata, ...(p.plan ? { plan: p.plan } : {}), channels: ["card", "bank", "ussd", "bank_transfer"] },
  });
}

export type PaystackTxn = {
  status: string; reference: string; amount: number; currency: string;
  customer: { customer_code: string; email: string };
  metadata?: Record<string, string> | string | null;
  plan?: string | { plan_code?: string } | null;
};

export const verifyTransaction = (reference: string) => ps<PaystackTxn>(`/transaction/verify/${encodeURIComponent(reference)}`);
export const disableSubscription = (code: string, token: string) => ps("/subscription/disable", { method: "POST", body: { code, token } });
export const manageLink = (code: string) => ps<{ link: string }>(`/subscription/${encodeURIComponent(code)}/manage/link`);

/** x-paystack-signature = hex HMAC-SHA512 of the raw body, keyed with the secret key. */
export function validSignature(raw: string, signature: string | null) {
  if (!signature || !paystackConfigured()) return false;
  const expected = createHmac("sha512", key()).update(raw).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
