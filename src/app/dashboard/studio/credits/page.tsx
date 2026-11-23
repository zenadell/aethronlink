import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { mockBilling } from "@/lib/paystack";
import { fmtMoney } from "@/lib/money";
import { packById } from "@/lib/posters/credits";
import { mockPayPosterPack } from "./actions";

export const metadata = { title: "Poster credits · Knotfy" };

/** Local test checkout for poster packs (shown only when Paystack isn't configured outside production). */
export default async function MockPosterCheckout({ searchParams }: { searchParams: Promise<{ pack?: string; ref?: string }> }) {
  if (!mockBilling()) redirect("/dashboard/studio?tab=poster");
  const user = await requireUser();
  const { pack: id = "", ref = "" } = await searchParams;
  const pack = packById(id);
  if (!pack) redirect("/dashboard/studio?tab=poster");
  return (
    <div className="mx-auto max-w-sm py-10">
      <div className="glass rounded-3xl p-6 text-center">
        <p className="rounded-full bg-warn-soft px-3 py-1 text-xs font-medium text-warn">Local test checkout, no money moves</p>
        <p className="mt-5 text-sm text-muted">{user.email}</p>
        <p className="font-display mt-1 text-4xl font-semibold">{fmtMoney(pack.price, "NGN")}</p>
        <p className="text-sm text-muted">{pack.credits} poster credits</p>
        <form action={mockPayPosterPack} className="mt-6 space-y-2">
          <input type="hidden" name="pack" value={pack.id} /><input type="hidden" name="ref" value={ref} />
          <button className="h-12 w-full rounded-full bg-ink font-semibold text-white">Simulate successful payment</button>
          <Link href="/dashboard/studio?tab=poster" className="block py-2 text-sm text-muted hover:text-ink">Simulate cancel</Link>
        </form>
      </div>
    </div>
  );
}
