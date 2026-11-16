import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { mockBilling } from "@/lib/paystack";
import { PRICES, type Interval } from "@/lib/plans";
import { mockPay } from "../actions";

export default async function MockCheckout({ searchParams }: { searchParams: Promise<{ ref?: string; interval?: string; mode?: string }> }) {
  if (!mockBilling()) redirect("/dashboard/billing");
  const user = await requireUser();
  const { ref = "", interval = "monthly", mode = "renew" } = await searchParams;
  const p = PRICES[interval as Interval] ?? PRICES.monthly;
  return (
    <div className="mx-auto max-w-sm py-10">
      <div className="rounded-3xl border border-line bg-surface p-6 text-center shadow-xl">
        <p className="rounded-full bg-warn-soft px-3 py-1 text-xs font-medium text-warn">Local test checkout, no money moves</p>
        <p className="mt-5 text-sm text-muted">{user.email}</p>
        <p className="font-display mt-1 text-4xl font-semibold">{p.label}</p>
        <p className="text-sm text-muted">Seller · per {p.per} · {mode === "renew" ? "auto-renew" : "one-off"}</p>
        <form action={mockPay} className="mt-6 space-y-2">
          <input type="hidden" name="ref" value={ref} /><input type="hidden" name="interval" value={interval} /><input type="hidden" name="mode" value={mode} />
          <button className="h-12 w-full rounded-full bg-ink font-semibold text-white">Simulate successful payment</button>
          <Link href="/dashboard/billing?error=unpaid" className="block py-2 text-sm text-muted hover:text-ink">Simulate cancel</Link>
        </form>
      </div>
    </div>
  );
}
