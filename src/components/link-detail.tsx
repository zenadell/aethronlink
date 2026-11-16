"use client";
import { useActionState, useState } from "react";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { addChannel, updateLink, type FormState } from "@/app/dashboard/actions";
import { Button, Input, Label, inputCls } from "./ui";
import { CountrySelect } from "./country-select";

export function AddChannelForm({ linkId, presets }: { linkId: string; presets: { key: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addChannel, undefined);
  const [custom, setCustom] = useState(false);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <form key={p.key} action={action}>
            <input type="hidden" name="linkId" value={linkId} /><input type="hidden" name="preset" value={p.key} />
            <button disabled={pending} className="h-8 rounded-full border border-dashed border-line-strong px-3 text-[13px] text-ink-2 transition hover:border-ink hover:bg-surface">+ {p.name}</button>
          </form>
        ))}
        <button onClick={() => setCustom((c) => !c)} className="h-8 rounded-full border border-dashed border-line-strong px-3 text-[13px] text-ink-2 hover:border-ink">+ Custom…</button>
      </div>
      {custom && (
        <form action={action} className="mt-3 flex gap-2">
          <input type="hidden" name="linkId" value={linkId} />
          <Input name="name" placeholder="e.g. Ankara drop video, Lagos flyer" className="!h-10" autoFocus />
          <Button size="md" disabled={pending}>Add</Button>
        </form>
      )}
      {state?.error && <p className="mt-2 text-sm text-danger">{state.error}</p>}
    </div>
  );
}

export function SettingsForm({ link }: { link: { id: string; title: string; primaryPhone: string; backupPhone: string | null; message: string; stampRef: boolean } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateLink, undefined);
  const country = parsePhoneNumberFromString(link.primaryPhone)?.country ?? "NG";
  const [c, setC] = useState<string>(country);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={link.id} />
      <div><Label htmlFor="s-title">Business name</Label><Input id="s-title" name="title" defaultValue={link.title} required /></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><Label>Country</Label><CountrySelect value={c} onChange={setC} /></div>
        <div><Label htmlFor="s-p">Main number</Label><Input id="s-p" name="primaryPhone" inputMode="tel" defaultValue={link.primaryPhone} required /></div>
        <div><Label htmlFor="s-b" hint="optional">Backup number</Label><Input id="s-b" name="backupPhone" inputMode="tel" defaultValue={link.backupPhone ?? ""} /></div>
      </div>
      <div><Label htmlFor="s-m">Starting message</Label><textarea id="s-m" name="message" rows={3} maxLength={500} defaultValue={link.message} className={`${inputCls} h-auto resize-none py-2.5`} /></div>
      <label className="flex items-start gap-3 rounded-xl border border-line bg-canvas/60 p-3 text-sm">
        <input type="checkbox" name="stampRef" defaultChecked={link.stampRef} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" />
        <span><b className="font-medium">Add ref codes to messages</b><br /><span className="text-muted">This is how sales get credited to the right channel. Turning it off means you choose the channel by hand when you log a sale.</span></span>
      </label>
      {state?.error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-ink">{state.ok}</p>}
      <Button disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
    </form>
  );
}
