// Creates (or finds) the six Knotfy plans on your Paystack account and prints the env lines to add.
// Safe to run more than once: an existing plan with the same name, amount and interval is reused.
// Usage: PAYSTACK_SECRET_KEY=sk_test_xxx node scripts/paystack-setup.mjs
const key = process.env.PAYSTACK_SECRET_KEY;
if (!key?.startsWith("sk_")) { console.error("Set PAYSTACK_SECRET_KEY (use your sk_test_ key first)."); process.exit(1); }

// Keep in sync with src/lib/plans.ts (amounts in kobo; yearly = 10 months).
const MONTHLY = { STARTER: 300000, PRO: 550000, BUSINESS: 1000000 };
const NAMES = { STARTER: "Starter", PRO: "Pro", BUSINESS: "Business" };
const plans = Object.entries(MONTHLY).flatMap(([tier, m]) => [
  { env: `PAYSTACK_PLAN_${tier}_MONTHLY`, name: `Knotfy ${NAMES[tier]} (monthly)`, interval: "monthly", amount: m },
  { env: `PAYSTACK_PLAN_${tier}_ANNUALLY`, name: `Knotfy ${NAMES[tier]} (yearly)`, interval: "annually", amount: m * 10 },
]);

const api = async (path, init = {}) => {
  const res = await fetch(`https://api.paystack.co${path}`, { ...init, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" } });
  const j = await res.json();
  if (!j.status) throw new Error(`${path}: ${j.message}`);
  return j.data;
};

const existing = await api("/plan?perPage=200");
for (const p of plans) {
  let found = existing.find((e) => e.name === p.name && e.amount === p.amount && e.interval === p.interval && e.currency === "NGN");
  if (!found) found = await api("/plan", { method: "POST", body: JSON.stringify({ name: p.name, interval: p.interval, amount: p.amount, currency: "NGN" }) });
  console.log(`${p.env}=${found.plan_code}`);
}
