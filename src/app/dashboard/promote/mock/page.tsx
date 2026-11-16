import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { mockBilling } from "@/lib/paystack";
import { fmtMoney } from "@/lib/money";
import { mockPayBoost } from "../actions";

export default async function MockBoostCheckout({ searchParams }: { searchParams: Promise<{ boost?: string; ref?: string }> }) {
  if (!mockBilling()) redirect("/dashboard/promote");
  const user = await requireUser();
  const { boost = "", ref = "" } = await searchParams;
  const b = await db.boost.findFirst({ where: { id: boost, userId: user.id } });
  if (!b) redirect("/dashboard/promote");
  return (
    <div className="mx-auto max-w-sm py-10">
      <div className="glass rounded-3xl p-6 text-center">
        <p className="rounded-full bg-warn-soft px-3 py-1 text-xs font-medium text-warn">Local test checkout, no money moves</p>
        <p className="mt-5 text-sm text-muted">{user.email}</p>
        <p className="font-display mt-1 text-4xl font-semibold">{fmtMoney(b.total, "NGN")}</p>
        <p className="text-sm text-muted">Boost · {b.days} days</p>
        <form action={mockPayBoost} className="mt-6 space-y-2">
          <input type="hidden" name="boost" value={b.id} /><input type="hidden" name="ref" value={ref} />
          <button className="h-12 w-full rounded-full bg-ink font-semibold text-white">Simulate successful payment</button>
          <Link href="/dashboard/promote" className="block py-2 text-sm text-muted hover:text-ink">Simulate cancel</Link>
        </form>
      </div>
    </div>
  );
}
