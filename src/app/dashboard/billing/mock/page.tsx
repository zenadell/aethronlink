import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { mockBilling } from "@/lib/paystack";
import { isInterval, isTier, price, tierName } from "@/lib/plans";
import { mockPay } from "../actions";

export default async function MockCheckout({ searchParams }: { searchParams: Promise<{ ref?: string; interval?: string; tier?: string; mode?: string }> }) {
  if (!mockBilling()) redirect("/dashboard/billing");
  const user = await requireUser();
  const sp = await searchParams;
  const ref = sp.ref ?? "", mode = sp.mode ?? "renew";
  const interval = isInterval(sp.interval) ? sp.interval : "monthly";
  const tier = isTier(sp.tier) ? sp.tier : "pro";
  const p = price(tier, interval);
  return (
    <div className="mx-auto max-w-sm py-10">
      <div className="glass rounded-3xl p-6 text-center">
        <p className="rounded-full bg-warn-soft px-3 py-1 text-xs font-medium text-warn">Local test checkout, no money moves</p>
        <p className="mt-5 text-sm text-muted">{user.email}</p>
        <p className="font-display mt-1 text-4xl font-semibold">{p.label}</p>
        <p className="text-sm text-muted">{tierName(tier)} · per {p.per} · {mode === "renew" ? "auto-renew" : "one-off"}</p>
        <form action={mockPay} className="mt-6 space-y-2">
          <input type="hidden" name="ref" value={ref} /><input type="hidden" name="interval" value={interval} /><input type="hidden" name="tier" value={tier} /><input type="hidden" name="mode" value={mode} />
          <button className="h-12 w-full rounded-full bg-ink font-semibold text-white">Simulate successful payment</button>
          <Link href="/dashboard/billing?error=unpaid" className="block py-2 text-sm text-muted hover:text-ink">Simulate cancel</Link>
        </form>
      </div>
    </div>
  );
}
