"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateShop } from "@/app/dashboard/actions";

/** v2: "Your online store". Buyers get a "Visit my store" button on the profile; Knotfy counts every tap. */
export function ShopField({ linkId, initial, name, taps, live }: { linkId: string; initial: string; name: string | null; taps: number; live: boolean }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const dirty = v.trim() !== initial;
  const save = () => start(async () => { setErr(null); const r = await updateShop(linkId, v); if (!r.ok) { setErr(r.error); return; } router.refresh(); });
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-[13px] font-medium text-muted">Your online store</h2>
        {!live && <span className="rounded-full bg-black/[.06] px-2 py-0.5 text-[11px] font-semibold text-ink-2">Admin preview · off for sellers</span>}
      </div>
      <div className="rounded-[20px] bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)]">
        <p className="text-[13px] text-muted">Have a store on Shoppwith, Selar, Shopify or your own website? Add it, and buyers get a <b className="font-medium text-ink-2">Visit my store</b> button on your profile. Your Knotfy link stays the one link for everything.</p>
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="mt-3 flex gap-2">
          <input value={v} onChange={(e) => setV(e.target.value)} placeholder="yourstore.shoppwith.com" inputMode="url" autoComplete="off" spellCheck={false} aria-label="Your store's address"
            className="h-11 min-w-0 flex-1 rounded-xl bg-[#f6f6f3] px-3.5 text-[16px] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
          <button disabled={busy || !dirty} className="h-11 shrink-0 rounded-full bg-ink px-4 text-[14px] font-medium text-white disabled:opacity-40">{busy ? "…" : v.trim() || !initial ? "Save" : "Remove"}</button>
        </form>
        {err && <p className="mt-2 text-[12.5px] text-warn">{err}</p>}
        {initial && !dirty && <p className="mt-2 text-[12.5px] text-muted">Showing as <b className="font-medium text-ink-2">{name}</b> · {taps} {taps === 1 ? "buyer" : "buyers"} opened your store from Knotfy in the last 30 days</p>}
      </div>
    </section>
  );
}
