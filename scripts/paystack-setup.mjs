// Creates the three Seller plans on your Paystack account and prints the env lines to add.
// Usage: PAYSTACK_SECRET_KEY=sk_test_xxx node scripts/paystack-setup.mjs
const key = process.env.PAYSTACK_SECRET_KEY;
if (!key?.startsWith("sk_")) { console.error("Set PAYSTACK_SECRET_KEY (use your sk_test_ key first)."); process.exit(1); }
const plans = [
  ["WEEKLY", "AethronLink Seller (weekly)", "weekly", 150000],
  ["MONTHLY", "AethronLink Seller (monthly)", "monthly", 450000],
  ["ANNUALLY", "AethronLink Seller (yearly)", "annually", 4500000],
];
for (const [env, name, interval, amount] of plans) {
  const res = await fetch("https://api.paystack.co/plan", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name, interval, amount, currency: "NGN" }),
  });
  const j = await res.json();
  if (!j.status) { console.error(`Failed ${name}:`, j.message); process.exit(1); }
  console.log(`PAYSTACK_PLAN_${env}="${j.data.plan_code}"`);
}
