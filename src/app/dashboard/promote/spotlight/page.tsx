import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { mockBilling } from "@/lib/paystack";
import { fmtMoney } from "@/lib/money";
import { spotlightPack } from "@/lib/spotlight";
import { mockPaySpotlight } from "../actions";

/** Local test checkout for Top of Explore (only when Paystack isn't configured outside production). */
export default async function MockSpotlightCheckout({ searchParams }: { searchParams: Promise<{ pack?: string; link?: string; ref?: string }> }) {
  if (!mockBilling()) redirect("/dashboard/promote");
  const user = await requireUser();
  const { pack: id = "", link = "", ref = "" } = await searchParams;
  const pack = spotlightPack(id);
  if (!pack) redirect("/dashboard/promote");
  return (
    <div className="mx-auto max-w-sm py-10">
      <div className="glass rounded-3xl p-6 text-center">
        <p className="rounded-full bg-warn-soft px-3 py-1 text-xs font-medium text-warn">Local test checkout, no money moves</p>
        <p className="mt-5 text-sm text-muted">{user.email}</p>
        <p className="font-display mt-1 text-4xl font-semibold">{fmtMoney(pack.price, "NGN")}</p>
        <p className="text-sm text-muted">Top of Explore · {pack.days} days</p>
        <form action={mockPaySpotlight} className="mt-6 space-y-2">
          <input type="hidden" name="pack" value={pack.id} /><input type="hidden" name="link" value={link} /><input type="hidden" name="ref" value={ref} />
          <button className="h-12 w-full rounded-full bg-ink font-semibold text-white">Simulate successful payment</button>
          <Link href="/dashboard/promote" className="block py-2 text-sm text-muted hover:text-ink">Simulate cancel</Link>
        </form>
      </div>
    </div>
  );
}
