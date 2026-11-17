"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { addChannel, updateLink, updateTrust, type FormState } from "@/app/dashboard/actions";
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
      {state?.error && <p className="mt-2 text-sm text-danger">{state.error}{state.upgrade && <> <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">Upgrade →</Link></>}</p>}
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div><Label>Country</Label><CountrySelect value={c} onChange={setC} /></div>
        <div><Label htmlFor="s-p">Main number</Label><Input id="s-p" name="primaryPhone" inputMode="tel" defaultValue={link.primaryPhone} required /></div>
        <div><Label htmlFor="s-b" hint="optional">Backup number</Label><Input id="s-b" name="backupPhone" inputMode="tel" defaultValue={link.backupPhone ?? ""} /></div>
      </div>
      <div><Label htmlFor="s-m">Starting message</Label><textarea id="s-m" name="message" rows={3} maxLength={500} defaultValue={link.message} className={`${inputCls} h-auto resize-none py-2.5`} /></div>
      <label className="flex items-start gap-3 rounded-xl border border-line bg-black/[.02] p-3 text-sm">
        <input type="checkbox" name="stampRef" defaultChecked={link.stampRef} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" />
        <span><b className="font-medium">Add ref codes to messages</b><br /><span className="text-muted">This is how sales get credited to the right channel. Turning it off means you choose the channel by hand when you log a sale.</span></span>
      </label>
      {state?.error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-ink">{state.ok}</p>}
      <Button disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
    </form>
  );
}

type TrustLink = { id: string; slug: string; trustEnabled: boolean; bio: string; city: string; deliveryTime: string; deliveryAreas: string; paymentMethods: string; refundPolicy: string; instagram: string; tiktok: string };

export function TrustForm({ link, url }: { link: TrustLink; url: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateTrust, undefined);
  const [on, setOn] = useState(link.trustEnabled);
  const ta = `${inputCls} h-auto resize-none py-2.5`;
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="id" value={link.id} />
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-black/[.02] p-3.5">
        <span className="text-sm"><b className="font-medium">Publish trust page</b><br /><span className="text-muted">Public at <span className="font-mono text-ink-2">{url.replace(/^https?:\/\//, "")}</span></span></span>
        <input type="checkbox" name="trustEnabled" checked={on} onChange={(e) => setOn(e.target.checked)} className="peer sr-only" />
        <span className="relative h-6 w-11 shrink-0 rounded-full bg-black/[.08] transition peer-checked:bg-brand peer-checked:shadow-[0_0_16px_rgba(10,159,92,.6)] after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Label htmlFor="t-bio" hint="280 max">About your business</Label><textarea id="t-bio" name="bio" rows={3} maxLength={280} defaultValue={link.bio} placeholder="Handmade leather bags. Every piece made to order in our Lagos studio." className={ta} /></div>
        <div><Label htmlFor="t-city">City</Label><Input id="t-city" name="city" defaultValue={link.city} placeholder="Lekki, Lagos" /></div>
        <div><Label htmlFor="t-dt">Delivery time</Label><Input id="t-dt" name="deliveryTime" defaultValue={link.deliveryTime} placeholder="1–2 days in Lagos, 3–5 days elsewhere" /></div>
        <div><Label htmlFor="t-da">Delivers to</Label><Input id="t-da" name="deliveryAreas" defaultValue={link.deliveryAreas} placeholder="Nationwide via GIG Logistics" /></div>
        <div><Label htmlFor="t-pm">Payment</Label><Input id="t-pm" name="paymentMethods" defaultValue={link.paymentMethods} placeholder="Bank transfer, pay on delivery in Lagos" /></div>
        <div className="sm:col-span-2"><Label htmlFor="t-rp">Refunds & returns</Label><textarea id="t-rp" name="refundPolicy" rows={2} maxLength={400} defaultValue={link.refundPolicy} placeholder="Wrong or damaged item? Full refund or exchange within 3 days of delivery." className={ta} /></div>
        <div><Label htmlFor="t-ig" hint="optional">Instagram</Label><Input id="t-ig" name="instagram" defaultValue={link.instagram} placeholder="@amakabags" /></div>
        <div><Label htmlFor="t-tt" hint="optional">TikTok</Label><Input id="t-tt" name="tiktok" defaultValue={link.tiktok} placeholder="@amakabags" /></div>
      </div>
      <p className="text-xs text-muted">We also show facts you can&apos;t edit: how long you&apos;ve been on Knotfy, how long you&apos;ve kept the same number, and how many sales you&apos;ve logged. Those are what make buyers trust the page.</p>
      {state?.ok && <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-ink">{state.ok}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending}>{pending ? "Saving…" : on ? "Save & publish" : "Save"}</Button>
        {link.trustEnabled && <a href={url} target="_blank" className="inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-ink-2 hover:bg-sunken">View page ↗</a>}
      </div>
    </form>
  );
}
