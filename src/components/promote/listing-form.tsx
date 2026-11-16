"use client";
import { useActionState } from "react";
import { requestListing, type PromoteState } from "@/app/dashboard/promote/actions";
import { CATEGORIES } from "@/lib/categories";
import { inputCls } from "../ui";

export function ListingForm({ linkId, category, listing }: { linkId: string; category: string; listing: string }) {
  const [s, action, pending] = useActionState<PromoteState, FormData>(requestListing, undefined);
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="linkId" value={linkId} />
      <div className="min-w-[220px] flex-1">
        <label htmlFor={`cat-${linkId}`} className="mb-1.5 block text-[13px] font-medium text-ink-2">What you sell</label>
        <select id={`cat-${linkId}`} name="category" defaultValue={category} className={inputCls}>
          <option value="">Choose a category…</option>
          {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.emoji} {c.name}</option>)}
        </select>
      </div>
      <button disabled={pending} className="h-12 rounded-full bg-ink px-5 text-[14px] font-medium text-white disabled:opacity-60">
        {pending ? "Saving…" : listing === "approved" ? "Save" : listing === "pending" ? "Update request" : listing === "rejected" ? "Ask again" : "List me on Explore"}
      </button>
      {listing === "approved" && <button name="unlist" value="1" disabled={pending} className="h-12 rounded-full px-4 text-[13.5px] text-muted hover:text-ink">Remove listing</button>}
      {s?.error && <p role="alert" className="w-full rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">{s.error}</p>}
      {s?.ok && <p className="w-full rounded-xl bg-brand-soft px-3 py-2 text-[13px] text-brand-ink">{s.ok}</p>}
    </form>
  );
}
