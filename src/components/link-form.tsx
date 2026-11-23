"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { createLink, type FormState } from "@/app/dashboard/actions";
import { Button, Input, Label, inputCls } from "./ui";
import { CountrySelect } from "./country-select";
import { CATEGORIES } from "@/lib/categories";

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

/** Asks the server whether this number is free, already the seller's own, or on another account. */
function usePhoneOwner(phone: string, country: string, valid: boolean) {
  const [r, setR] = useState<{ ok: boolean; reason: string | null; key: string } | null>(null);
  useEffect(() => {
    if (!valid) { setR(null); return; }
    const key = `${country}:${phone}`;
    const t = setTimeout(async () => {
      try { const j = await (await fetch(`/api/phone?n=${encodeURIComponent(phone)}&c=${country}`)).json(); setR({ ...j, key }); } catch {}
    }, 350);
    return () => clearTimeout(t);
  }, [phone, country, valid]);
  return r && r.key === `${country}:${phone}` ? r : null;
}

function phoneState(v: string, c: string) {
  if (!v.trim()) return null;
  const p = parsePhoneNumberFromString(v, c as CountryCode);
  return p?.isValid() ? { ok: true, pretty: p.formatInternational() } : { ok: false, pretty: "" };
}

/** Onboarding step 1: what do you sell? Picks the Explore category and tunes the agent's writing. */
function SellPicker({ value, onPick, onNext }: { value: string; onPick: (k: string) => void; onNext: () => void }) {
  return (
    <div className="mx-auto max-w-[760px]">
      <div className="flex items-center gap-1.5"><span className="h-1.5 w-8 rounded-full bg-[#0b3d26]" /><span className="h-1.5 w-8 rounded-full bg-black/[.08]" /></div>
      <p className="mt-2 text-[12.5px] text-muted">Step 1 of 2</p>
      <h2 className="mt-3 text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink sm:text-[40px]">What do you sell?</h2>
      <p className="mt-2 max-w-lg text-[14.5px] text-muted">Your agent uses this to write posts and replies in the right voice, and to list you in the right place on Explore.</p>
      <div role="radiogroup" aria-label="What you sell" className="mt-6 grid grid-cols-2 gap-2.5 rounded-[26px] bg-black/[.035] p-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {CATEGORIES.map((c) => {
          const on = value === c.key;
          return (
            <button type="button" role="radio" aria-checked={on} key={c.key} onClick={() => onPick(c.key)}
              className={`relative flex min-h-[104px] flex-col items-start justify-between rounded-[20px] p-3.5 text-left transition active:scale-[.98] ${on ? "bg-[#0b3d26] text-white shadow-[0_14px_30px_-14px_rgba(5,60,35,.8)]" : "bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.05)] hover:shadow-[0_0_0_1px_rgba(0,0,0,.14)]"}`}>
              <span className="text-[26px] leading-none">{c.emoji}</span>
              <span className="text-[14px] font-semibold leading-tight">{c.name}</span>
              {on && <span className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-[#00c46a] text-[12px] font-bold text-[#06140c]">✓</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-6 flex items-center gap-3">
        <button type="button" onClick={onNext} disabled={!value} className="h-12 rounded-full bg-[#00c46a] px-7 text-[15px] font-semibold text-[#06140c] shadow-[0_10px_24px_-12px_rgba(0,160,85,.9)] transition hover:bg-[#00b862] disabled:opacity-40">Continue</button>
        <button type="button" onClick={onNext} className="h-12 rounded-full px-4 text-[14px] text-muted hover:text-ink">Skip for now</button>
      </div>
    </div>
  );
}

export function NewLinkForm({ initialSlug = "", welcome = false }: { initialSlug?: string; welcome?: boolean }) {
  const [step, setStep] = useState(welcome ? 1 : 2);
  const [category, setCategory] = useState("");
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
  const owner = usePhoneOwner(phone, country, !!ps?.ok);

  useEffect(() => {
    if (!slugTouched) setSlug(title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32));
  }, [title, slugTouched]);

  if (step === 1) return <SellPicker value={category} onPick={setCategory} onNext={() => setStep(2)} />;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
      <form action={action} className="space-y-6">
        <input type="hidden" name="category" value={category || f.category || ""} />
        {welcome && (
          <div>
            <div className="flex items-center gap-1.5"><span className="h-1.5 w-8 rounded-full bg-[#00c46a]" /><span className="h-1.5 w-8 rounded-full bg-[#0b3d26]" /></div>
            <p className="mt-2 text-[12.5px] text-muted">Step 2 of 2 · <button type="button" onClick={() => setStep(1)} className="underline-offset-2 hover:text-ink hover:underline">Back</button></p>
            <h2 className="mt-3 text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink sm:text-[40px]">Claim your link</h2>
          </div>
        )}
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
            <div><Label>Country</Label><CountrySelect value={country} onChange={setCountry} /></div>
            <div>
              <Label htmlFor="primaryPhone">WhatsApp number</Label>
              <Input id="primaryPhone" name="primaryPhone" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 123 4567" required />
              {ps && (owner && !owner.ok
                ? <p className="mt-1.5 text-xs text-danger">{owner.reason}</p>
                : <p className={`mt-1.5 text-xs ${ps.ok ? "text-brand" : "text-danger"}`}>{ps.ok ? `✓ ${ps.pretty}` : "Not a valid number yet"}</p>)}
              {owner?.ok && owner.reason && <p className="mt-1 text-xs text-muted">{owner.reason}</p>}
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

        {state?.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}{state.upgrade && <> <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">See Pro plan →</Link></>}</p>}
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending || owner?.ok === false}>{pending ? "Creating…" : "Create my link"}</Button>
      </form>

      <aside className="lg:sticky lg:top-10 lg:self-start">
        <p className="mb-3 text-[13px] font-medium text-muted">What your buyer sees</p>
        <PhonePreview name={title || "Your business"} message={msg} ok={!!ps?.ok} pretty={ps?.pretty} />
      </aside>
    </div>
  );
}

export function PhonePreview({ name, message, ok, pretty }: { name: string; message: string; ok?: boolean; pretty?: string }) {
  return (
    <div className="mx-auto w-full max-w-[320px] rounded-[44px] bg-gradient-to-b from-[#e6e6ea] via-[#cfcfd4] to-[#b8b8be] p-[9px] shadow-[0_0_0_1px_rgba(0,0,0,.08),0_40px_80px_-30px_rgba(0,0,0,.35)]">
      <div className="overflow-hidden rounded-[36px] bg-[#f6f6f8]">
        <div className="flex items-center gap-2.5 border-b border-black/[.06] bg-white px-4 pb-3 pt-7 text-ink">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] text-sm font-semibold text-white">{name.charAt(0).toUpperCase()}</div>
          <div className="min-w-0"><p className="truncate text-[13.5px] font-medium">{name}</p><p className="text-[11px] text-brand">{ok ? pretty : "your number"}</p></div>
        </div>
        <div className="flex h-[300px] flex-col justify-end gap-2 p-3">
          <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-[18px] rounded-br-[6px] bg-[#dcf5e7] px-3 py-2 text-[13px] text-ink">
            {message.trim() || "Hi!"}
            {"\n\n"}<span className="font-mono text-[11.5px] text-brand-ink">(ref IG-K7Q2)</span>
          </div>
          <div className="flex h-10 items-center rounded-full border border-black/[.08] bg-black/[.04] px-4 text-[12.5px] text-faint">Message</div>
        </div>
      </div>
    </div>
  );
}
