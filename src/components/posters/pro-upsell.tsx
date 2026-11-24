"use client";
import { StatusSheet } from "../status-sheet";

/**
 * Shown to Starter sellers: what the Pro AI redesign makes, next to the Signature poster they have,
 * with the way to upgrade. Opens after their first Signature poster and when they tap a Pro design.
 */
export function ProUpsell({ open, onClose, mine }: { open: boolean; onClose: () => void; mine?: string | null }) {
  return (
    <StatusSheet open={open} state="success" onClose={onClose} title="Want designer-made posters?"
      icon={
        <div className="grid grid-cols-2 gap-2.5 text-left">
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mine ?? "/upsell/redesign-before.jpg"} alt="" className="aspect-[4/5] w-full rounded-[14px] object-cover shadow-[0_0_0_1px_rgba(0,0,0,.06)]" />
            <figcaption className="mt-1.5 text-[11.5px] text-muted">{mine ? "Yours now · Signature" : "A design from the library"}</figcaption>
          </figure>
          <figure className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/upsell/redesign-after.jpg" alt="A poster made by the AI redesign" className="aspect-[4/5] w-full rounded-[14px] object-cover object-top shadow-[0_8px_30px_-8px_rgba(0,0,0,.35)]" />
            <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10.5px] font-semibold text-white">✦ Pro</span>
            <figcaption className="mt-1.5 text-[11.5px] font-medium text-ink-2">With Pro · AI redesign</figcaption>
          </figure>
        </div>
      }
      body={
        <ul className="mt-1 space-y-1 text-left text-[13px] leading-snug">
          <li>✦ Pick any design from the poster library: sales, Christmas, food, fashion, beauty…</li>
          <li>✦ The AI repaints the whole artwork for your business, your product and your link</li>
          <li>✦ Checked for quality, then change anything by asking</li>
        </ul>
      }
      actions={[{ label: "Maybe later" }, { label: "Upgrade to Pro", href: "/dashboard/billing", primary: true }]} />
  );
}
