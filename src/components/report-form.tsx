"use client";
import { useActionState } from "react";
import { submitReport, type ReportState } from "@/app/p/[slug]/report/actions";
import { Button, Label, inputCls } from "./ui";

const REASONS = ["Paid but never received", "Item not as described", "Impersonating another seller", "Abusive or threatening", "Other"];

export function ReportForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState<ReportState, FormData>(submitReport, undefined);
  if (state?.ok) return <p className="rounded-2xl bg-brand-soft p-5 text-brand-ink">Thanks. Our team reviews every report. If we can confirm a pattern of problems, this seller&apos;s page is taken down.</p>;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">What happened?</legend>
        {REASONS.map((r) => (
          <label key={r} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-[14.5px] has-[:checked]:border-ink">
            <input type="radio" name="reason" value={r} required className="accent-[var(--ink)]" /> {r}
          </label>
        ))}
      </fieldset>
      <div><Label htmlFor="details" hint="optional">Details</Label><textarea id="details" name="details" rows={4} maxLength={1000} className={`${inputCls} h-auto resize-none py-2.5`} placeholder="Dates, amounts, what was agreed…" /></div>
      <div><Label htmlFor="contact" hint="optional">How can we reach you?</Label><input id="contact" name="contact" className={inputCls} placeholder="Email or phone" /></div>
      {state?.error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
      <Button size="lg" className="w-full" disabled={pending}>{pending ? "Sending…" : "Send report"}</Button>
    </form>
  );
}
