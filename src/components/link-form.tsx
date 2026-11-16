"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { createLink, type FormState } from "@/app/dashboard/actions";
import { Button, Input, Label, inputCls } from "./ui";
import { CountrySelect } from "./country-select";

const HOST = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/^https?:\/\//, "");

function useSlugCheck(slug: string) {
  const [r, setR] = useState<{ ok: boolean; reason: string | null; slug: string } | null>(null);
  useEffect(() => {
    if (!slug) { setR(null); return; }
    const t = setTimeout(async () => {
      try { setR(await (await fetch(`/api/slug?s=${encodeURIComponent(slug)}`)).json()); } catch {}
    }, 280);
    return () => clearTimeout(t);
  }, [slug]);
  return r;
}

function phoneState(v: string, c: string) {
  if (!v.trim()) return null;
  const p = parsePhoneNumberFromString(v, c as CountryCode);
  return p?.isValid() ? { ok: true, pretty: p.formatInternational() } : { ok: false, pretty: "" };
}

export function NewLinkForm({ initialSlug = "" }: { initialSlug?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createLink, undefined);
  const f = state?.fields ?? {};
  const [title, setTitle] = useState(f.title ?? "");
  const [slug, setSlug] = useState(f.slug ?? initialSlug);
  const [slugTouched, setSlugTouched] = useState(!!(f.slug || initialSlug));
  const [country, setCountry] = useState(f.country ?? "NG");
  const [phone, setPhone] = useState(f.primaryPhone ?? "");
  const [msg, setMsg] = useState(f.message ?? "Hi! I saw your post and I'd like to order.");
  const check = useSlugCheck(slug);
  const ps = phoneState(phone, country);

  useEffect(() => {
    if (!slugTouched) setSlug(title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32));
  }, [title, slugTouched]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <form action={action} className="space-y-6">
        <section className="space-y-4">
          <div>
            <Label htmlFor="title">Business or brand name</Label>
            <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Amaka Bags" required autoFocus />
          </div>
          <div>
            <Label htmlFor="slug" hint={check && (check.ok ? <span className="font-medium text-brand">✓ Available</span> : <span className="text-danger">{check.reason}</span>)}>Your link</Label>
            <div className={`flex h-11 items-center overflow-hidden rounded-xl border bg-surface transition focus-within:ring-4 focus-within:ring-brand/10 ${check && !check.ok ? "border-danger/60" : "border-line focus-within:border-brand"}`}>
              <span className="flex h-full items-center border-r border-line bg-canvas px-3 text-[14px] text-muted">{HOST}/</span>
              <input id="slug" name="slug" value={slug} onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }}
                placeholder="amakabags" className="h-full min-w-0 flex-1 bg-transparent px-3 font-medium outline-none" required />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
            <div><Label>Country</Label><CountrySelect value={country} onChange={setCountry} /></div>
            <div>
              <Label htmlFor="primaryPhone">WhatsApp number</Label>
              <Input id="primaryPhone" name="primaryPhone" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 123 4567" required />
              {ps && <p className={`mt-1.5 text-xs ${ps.ok ? "text-brand" : "text-danger"}`}>{ps.ok ? `✓ ${ps.pretty}` : "Not a valid number yet"}</p>}
            </div>
          </div>
          <div>
            <Label htmlFor="backupPhone" hint="optional · recommended">Backup number</Label>
            <Input id="backupPhone" name="backupPhone" inputMode="tel" defaultValue={f.backupPhone} placeholder="A second line you control" />
            <p className="mt-1.5 text-xs text-muted">If WhatsApp ever bans your main number, one tap moves every link and printed QR code to this one.</p>
          </div>
        </section>

        <section>
          <Label htmlFor="message" hint={`${msg.length}/500`}>Message buyers start with</Label>
          <textarea id="message" name="message" rows={3} maxLength={500} value={msg} onChange={(e) => setMsg(e.target.value)} className={`${inputCls} h-auto resize-none py-2.5`} />
          <p className="mt-1.5 text-xs text-muted">We add a short ref code like <code className="font-mono">(ref IG-K7Q2)</code> so you know which post sent each buyer.</p>
        </section>

        {state?.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}{state.upgrade && <> <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">See Seller plan →</Link></>}</p>}
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>{pending ? "Creating…" : "Create my link"}</Button>
      </form>

      <aside className="lg:sticky lg:top-10 lg:self-start">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted">What your buyer sees</p>
        <PhonePreview name={title || "Your business"} message={msg} ok={!!ps?.ok} pretty={ps?.pretty} />
      </aside>
    </div>
  );
}

export function PhonePreview({ name, message, ok, pretty }: { name: string; message: string; ok?: boolean; pretty?: string }) {
  return (
    <div className="mx-auto w-full max-w-[320px] rounded-[38px] border border-white/15 bg-gradient-to-b from-[#1a2220] to-[#0b100e] p-2.5 shadow-[0_40px_80px_-30px_rgba(0,0,0,.9),0_0_80px_-30px_rgba(52,211,153,.4)]">
      <div className="overflow-hidden rounded-[30px] bg-[#0b1411]">
        <div className="flex items-center gap-2.5 border-b border-white/5 bg-[#101a17] px-4 pb-3 pt-6 text-ink">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-signal to-brand text-sm font-bold text-canvas">{name.charAt(0).toUpperCase()}</div>
          <div className="min-w-0"><p className="truncate text-[13.5px] font-medium">{name}</p><p className="text-[11px] text-brand">{ok ? pretty : "your number"}</p></div>
        </div>
        <div className="flex h-[300px] flex-col justify-end gap-2 p-3">
          <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md border border-white/[.06] bg-[#16231f] px-3 py-2 text-[13px] text-ink">
            {message.trim() || "Hi!"}
            {"\n\n"}<span className="font-mono text-[11.5px] text-signal">(ref IG-K7Q2)</span>
          </div>
          <div className="flex h-10 items-center rounded-full border border-white/5 bg-white/[.04] px-4 text-[12.5px] text-faint">Message</div>
        </div>
      </div>
    </div>
  );
}
