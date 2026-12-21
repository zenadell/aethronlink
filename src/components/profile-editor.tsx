"use client";
import { parseTrade } from "@/lib/trade";
import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { confirmSocial, deletePhoto, updatePhotoDetails, updateSocials, updateTrust, uploadPhoto, type FormState } from "@/app/dashboard/actions";
import { handleProblem } from "@/lib/social-check";
import { fmtMoney } from "@/lib/money";
import { writeBio } from "@/app/dashboard/bio-actions";
import { CATEGORIES } from "@/lib/categories";
import { PLATFORMS, SOCIAL_KEYS, MAX_SOCIALS, type Social, type SocialKey } from "@/lib/socials";
import { SocialIcon } from "./social-icon";
import { draftUrl, setDraft, useDraft } from "@/lib/preview-draft";
import { Avatar } from "./avatar";
import { StatusSheet } from "./status-sheet";

/* ── Image upload: resized in the browser (logo 400px square, photos 1080px long side) ── */
export async function toJpeg(file: File, kind: "logo" | "photo") {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    if (kind === "logo") {
      const S = 400, s = Math.min(im.naturalWidth, im.naturalHeight);
      c.width = c.height = S;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, S, S);
      ctx.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, S, S);
    } else {
      const k = Math.min(1, 1080 / Math.max(im.naturalWidth, im.naturalHeight));
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      ctx.drawImage(im, 0, 0, c.width, c.height);
    }
    let q = 0.84, out = c.toDataURL("image/jpeg", q);
    while (out.length > 800_000 && q > 0.5) { q -= 0.08; out = c.toDataURL("image/jpeg", q); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

/** A hidden file input + form; `render` gets an open() function and the pending state. */
export function Upload({ linkId, kind, first, room = 1, onNote, render }: { linkId: string; kind: "logo" | "photo"; first?: boolean; room?: number; onNote?: (note: string) => void; render: (open: () => void, busy: boolean) => React.ReactNode }) {
  const [state, action, pending] = useActionState<FormState, FormData>(uploadPhoto, undefined);
  const file = useRef<HTMLInputElement>(null), form = useRef<HTMLFormElement>(null), img = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const router = useRouter();
  // Several photos picked at once: add them one after another, in the order picked, until the page is full.
  async function many(list: File[]) {
    const take = list.slice(0, room);
    let added = 0, err = "";
    for (const [i, f] of take.entries()) {
      onNote?.(`Adding photo ${i + 1} of ${take.length}…`);
      const fd = new FormData();
      fd.set("linkId", linkId); fd.set("kind", kind); fd.set("image", await toJpeg(f, kind));
      if (first && i === 0) fd.set("first", "1");
      const r = await uploadPhoto(undefined, fd).catch(() => ({ error: "Couldn't upload. Check your connection." } as FormState));
      if (r?.error) { err = r.error; break; }
      added++;
    }
    router.refresh();
    const extra = list.length - take.length;
    onNote?.(err ? `${added ? `Added ${added}. ` : ""}${err}` : `Added ${added} photo${added === 1 ? "" : "s"}.${extra > 0 ? ` Your page holds 6, so the last ${extra} ${extra === 1 ? "wasn't" : "weren't"} added.` : ""}`);
  }
  return (
    <form ref={form} action={action} className="contents">
      <input type="hidden" name="linkId" value={linkId} /><input type="hidden" name="kind" value={kind} />
      {first && <input type="hidden" name="first" value="1" />}
      <input ref={img} type="hidden" name="image" />
      <input ref={file} type="file" accept="image/*" multiple={kind === "photo" && room > 1} className="hidden" onChange={async (e) => {
        const files = Array.from(e.target.files ?? []); if (!files.length) return;
        setReading(true);
        try {
          if (files.length > 1) await many(files);
          else { img.current!.value = await toJpeg(files[0], kind); form.current!.requestSubmit(); }
        } finally { setReading(false); e.target.value = ""; }
      }} />
      {render(() => file.current?.click(), pending || reading)}
      {state?.error && <span role="alert" className="sr-only">{state.error}</span>}
    </form>
  );
}

export const Camera = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h3l1.5-2h7L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
export const Spinner = () => <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />;

/* ── 1. The header exactly as buyers see it: cover + logo, edited in place ── */
export function ProfileHeader({ linkId, title, subtitle, logo, cover, previewHref }: { linkId: string; title: string; subtitle: string; logo: string | null; cover: string | null; previewHref: string }) {
  return (
    <section className="overflow-hidden rounded-[24px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)]">
      <div className="relative h-[150px] bg-[#f1f1ee] sm:h-[170px]">
        {cover ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photo/${cover}`} alt="" className="h-full w-full object-cover" />
            <div className="absolute right-3 top-3">
              <Upload linkId={linkId} kind="photo" first render={(open, busy) => (
                <button type="button" onClick={open} disabled={busy} className="flex h-8 items-center gap-1.5 rounded-full bg-black/50 px-3 text-[12.5px] font-medium text-white backdrop-blur-md transition hover:bg-black/65">
                  {busy ? <Spinner /> : <Camera />} Change cover
                </button>
              )} />
            </div>
          </>
        ) : (
          <div className="grid h-full place-items-center">
            <Upload linkId={linkId} kind="photo" first render={(open, busy) => (
              <button type="button" onClick={open} disabled={busy} className="flex h-9 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08),0_1px_2px_rgba(0,0,0,.05)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.16)]">
                {busy ? <Spinner /> : <Camera />} Add a cover photo
              </button>
            )} />
          </div>
        )}
      </div>
      <div className="px-5 pb-5">
        <div className="flex items-end justify-between">
          <Upload linkId={linkId} kind="logo" render={(open, busy) => (
            <button type="button" onClick={open} disabled={busy} aria-label={logo ? "Change logo" : "Add logo"} className="relative -mt-10 h-[84px] w-[84px] shrink-0 rounded-full border-4 border-white bg-[#0f2a1e] shadow-[0_8px_20px_-10px_rgba(0,0,0,.5)]">
              <span className="block h-full w-full overflow-hidden rounded-full">
                <Avatar name={title} src={logo ? `/api/photo/${logo}` : null} size={76} />
              </span>
              <span className="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08),0_2px_6px_rgba(0,0,0,.15)]">{busy ? <Spinner /> : <Camera />}</span>
            </button>
          )} />
          <a href={previewHref} target="_blank" className="mb-1 flex h-8 items-center gap-1 rounded-full bg-black/[.04] px-3 text-[12.5px] font-medium text-ink-2 transition hover:bg-black/[.07] xl:hidden">Preview ↗</a>
        </div>
        <p className="mt-3 text-[19px] font-semibold tracking-[-0.02em] text-ink">{title}</p>
        <p className="text-[13px] text-muted">{subtitle}</p>
        {logo && (
          <form action={deletePhoto} className="mt-2"><input type="hidden" name="id" value={logo} /><button className="text-[12.5px] text-muted underline-offset-2 hover:text-ink hover:underline">Remove logo</button></form>
        )}
      </div>
    </section>
  );
}

/* ── 2. Photos: a tidy strip, add tile the same size ── */
type Item = { id: string; name: string; price: number | null; place?: string };

/** Name and price for one product photo. */
function ItemDetails({ item, currency, onDone, album }: { item: Item; currency: string; onDone: () => void; album?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePhotoDetails, undefined);
  useEffect(() => { if (state?.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="mt-3 rounded-[16px] bg-white p-3.5 shadow-[0_0_0_1px_rgba(0,0,0,.06),0_8px_24px_-12px_rgba(0,0,0,.18)]">
      <input type="hidden" name="id" value={item.id} />
      <div className="flex gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/photo/${item.id}`} alt="" className="h-[74px] w-[58px] shrink-0 rounded-[10px] object-cover" />
        <div className="min-w-0 flex-1 space-y-2">
          <input name="name" defaultValue={item.name} maxLength={80} placeholder="Name, e.g. Leather tote bag or 4-bed duplex" className="h-10 w-full min-w-0 rounded-[10px] bg-black/[.04] px-3 text-[14px] outline-none placeholder:text-faint focus:bg-black/[.06]" />
          <input name="place" defaultValue={item.place ?? ""} maxLength={80} placeholder="Location, e.g. Abakaliki, Ebonyi (optional)" className="h-10 w-full min-w-0 rounded-[10px] bg-black/[.04] px-3 text-[14px] outline-none placeholder:text-faint focus:bg-black/[.06]" />
          <div className="flex items-center rounded-[10px] bg-black/[.04] focus-within:bg-black/[.06]">
            <span className="pl-3 text-[13px] text-muted">{currency}</span>
            <input name="price" inputMode="decimal" defaultValue={item.price != null ? String(item.price / 100) : ""} placeholder="Price (optional)" className="h-10 w-0 min-w-0 flex-1 bg-transparent px-2 text-[14px] outline-none placeholder:text-faint" />
          </div>
        </div>
      </div>
      {state?.error && <p className="mt-2 text-[12.5px] text-red-600">{state.error}</p>}
      {album && (
        <Link href={`/dashboard/album/${item.id}`} className="mt-3 flex items-center justify-between rounded-[12px] bg-black/[.04] px-3 py-2.5 text-[13.5px] font-medium text-ink transition hover:bg-black/[.07]">
          <span>Album: more photos, a video, before and after</span><span aria-hidden>→</span>
        </Link>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[11.5px] leading-snug text-faint">Named products can show on Google on the Business plan.</p>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={onDone} className="h-9 rounded-full px-3 text-[13px] text-muted hover:text-ink">Cancel</button>
          <button disabled={pending} className="h-9 rounded-full bg-ink px-4 text-[13px] font-medium text-white disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </form>
  );
}

export function PhotoStrip({ linkId, photos, items = [], currency = "NGN", cover = true, albums = false }: { linkId: string; photos: string[]; items?: Item[]; currency?: string; cover?: boolean; albums?: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const info = (id: string) => items.find((x) => x.id === id);
  const open = editing ? info(editing) : undefined;
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-[13px] font-medium text-muted">Photos</h2>
        <span className="text-[12px] text-faint">{photos.length} of 6{cover ? " · first one is your cover" : ""}</span>
      </div>
      {albums && photos.length > 0 && (
        <p className="mb-2 rounded-[12px] bg-[#0a9f5c]/[.08] px-3 py-2 text-[12.5px] leading-snug text-ink-2">
          <span className="mr-1.5 inline-block rounded-full bg-[#0a9f5c] px-1.5 py-px align-[1px] text-[10px] font-semibold uppercase tracking-wide text-white">New</span>
          Tap a photo, then <b className="font-semibold text-ink">Album</b>, to add more photos, a video, before and after, and dates.
        </p>
      )}
      {/* A grid that always fits the screen: no half-hidden tiles or sideways scrolling on phones. */}
      <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
        {photos.map((id, i) => (
          <div key={id} className="relative aspect-[92/116] overflow-hidden sm:h-[116px] sm:w-[92px] rounded-[14px] bg-black/[.04] shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
            <button type="button" onClick={() => setEditing(editing === id ? null : id)} aria-label="Add name and price" className="block h-full w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photo/${id}`} alt={info(id)?.name ?? ""} className="h-full w-full object-cover" />
            </button>
            {cover && i === 0 && !info(id)?.name && <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">Cover</span>}
            {info(id)?.name ? (
              <span className="pointer-events-none absolute inset-x-1 bottom-1 truncate rounded-[8px] bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">{info(id)!.price != null ? fmtMoney(info(id)!.price!, currency) : info(id)!.name}</span>
            ) : (
              <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-white/85 px-1.5 py-0.5 text-[9.5px] font-medium text-ink">+ Name</span>
            )}
            <form action={deletePhoto} className="absolute right-1.5 top-1.5"><input type="hidden" name="id" value={id} /><button aria-label="Remove photo" className="grid h-6 w-6 place-items-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg></button></form>
          </div>
        ))}
        {photos.length < 6 && (
          <Upload linkId={linkId} kind="photo" room={6 - photos.length} onNote={setNote} render={(open, busy) => (
            <button type="button" onClick={open} disabled={busy} className="grid aspect-[92/116] w-full place-items-center rounded-[14px] bg-white text-muted sm:h-[116px] sm:w-[92px] shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.1)] transition hover:text-ink hover:shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.25)]">
              {busy ? <Spinner /> : <span className="text-center text-[11.5px] font-medium sm:text-[12px]"><span className="mx-auto mb-1 grid h-7 w-7 place-items-center rounded-full bg-black/[.05] text-[16px] leading-none text-ink">+</span>{6 - photos.length > 1 ? "Add photos" : "Add photo"}</span>}
            </button>
          )} />
        )}
      </div>
      {note && <p role="status" className="mt-2 px-1 text-[12.5px] font-medium text-[#0a7a47]">{note}</p>}
      {open && <ItemDetails key={open.id} item={open} currency={currency} album={albums} onDone={() => setEditing(null)} />}
      {!open && photos.length > 0 && <p className="mt-2 px-1 text-[12px] text-faint">Tap a photo to add its name and price.</p>}
    </section>
  );
}

/* ── 3. Socials: rows like the public page; add by tapping a platform ── */
export function SocialsEditor({ linkId, initial, limit, planName, confirmed = [], missing = [] }: { linkId: string; initial: Social[]; limit: number; planName: string; confirmed?: string[]; missing?: string[] }) {
  const [ok, setOk] = useState<string[]>(confirmed);
  const [state, action, pending] = useActionState<FormState, FormData>(updateSocials, undefined);
  const [list, setList] = useState<Social[]>(initial);
  const [focus, setFocus] = useState<number | null>(null);
  const saved = useRef(JSON.stringify(initial));
  const clean = JSON.stringify(list.filter((x) => x.h.trim()));
  const dirty = clean !== saved.current;
  useEffect(() => { if (state?.ok) saved.current = clean; }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { if (focus !== null) inputs.current[focus]?.focus(); }, [focus, list.length]);
  const available = SOCIAL_KEYS.filter((k) => !list.some((x) => x.p === k));

  return (
    <section>
      <h2 className="mb-2 px-1 text-[13px] font-medium text-muted">Socials</h2>
      <form action={action} className="overflow-hidden rounded-[20px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)]">
        <input type="hidden" name="linkId" value={linkId} />
        <input type="hidden" name="socials" value={clean} />
        {list.length > 0 && (
          <ul className="divide-y divide-black/[.05]">
            {list.map((x, i) => (
              <li key={`${x.p}-${i}`} className="flex items-center gap-3 py-2.5 pl-4 pr-2">
                <SocialIcon p={x.p} size={34} />
                <label className={`min-w-0 flex-1 ${i >= limit ? "opacity-55" : ""}`}>
                  <span className="block text-[11.5px] font-medium text-muted">{PLATFORMS[x.p].name}{i >= limit && <span className="ml-1.5 rounded-full bg-warn-soft px-1.5 py-px text-[10.5px] text-warn">Hidden on your plan</span>}</span>
                  <input ref={(el) => { inputs.current[i] = el; }} value={x.h} onChange={(e) => setList((l) => l.map((y, j) => (j === i ? { ...y, h: e.target.value } : y)))}
                    placeholder={PLATFORMS[x.p].placeholder} className="block w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-faint" />
                  {(() => {
                    const h = x.h.trim().replace(/^@/, "");
                    const typo = handleProblem(x.p, h);
                    if (typo) return <span className="mt-0.5 block text-[12px] leading-snug text-warn">{typo}</span>;
                    if (missing.includes(`${x.p}:${h}`)) return <span className="mt-0.5 block text-[12px] leading-snug text-danger">We couldn&apos;t find this account on {PLATFORMS[x.p].name}. Check the spelling.</span>;
                    return null;
                  })()}
                </label>
                {x.h.trim() && !handleProblem(x.p, x.h.trim().replace(/^@/, "")) && (
                  ok.includes(`${x.p}:${x.h.trim().replace(/^@/, "")}`)
                    ? <span className="shrink-0 rounded-full bg-[#f1fbf5] px-2.5 py-1 text-[11.5px] font-semibold text-[#0a7d48]">✓ Opens</span>
                    : <a href={PLATFORMS[x.p].url(x.h.trim().replace(/^@/, ""))} target="_blank" rel="noopener noreferrer"
                        onClick={() => { const h = x.h.trim().replace(/^@/, ""); setOk((o) => [...o, `${x.p}:${h}`]); void confirmSocial(linkId, x.p, h).catch(() => null); }}
                        className="shrink-0 rounded-full bg-black/[.05] px-2.5 py-1 text-[11.5px] font-semibold text-ink hover:bg-black/[.08]">Check it opens ↗</a>
                )}
                <button type="button" aria-label={`Remove ${PLATFORMS[x.p].name}`} onClick={() => setList((l) => l.filter((_, j) => j !== i))} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-faint transition hover:bg-black/[.05] hover:text-ink">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        {list.length >= limit && limit < MAX_SOCIALS && (
          <div className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 ${list.length ? "border-t border-black/[.05]" : ""}`}>
            <p className="text-[12.5px] text-muted">{planName} shows {limit} social link{limit === 1 ? "" : "s"}. {limit < 3 ? "Pro shows 3, Business shows them all." : "Business shows them all."}</p>
            <Link href="/dashboard/billing" className="h-8 rounded-full bg-ink px-3.5 text-[12.5px] font-medium leading-8 text-white">See plans</Link>
          </div>
        )}
        {list.length < Math.min(limit, MAX_SOCIALS) && available.length > 0 && (
          <div className={`px-4 py-3.5 ${list.length ? "border-t border-black/[.05]" : ""}`}>
            <p className="text-[12.5px] text-muted">{list.length ? "Add another" : "Add where buyers can find you"}</p>
            <div className="mt-2.5 grid grid-cols-4 gap-1 min-[400px]:grid-cols-5 sm:flex sm:flex-wrap sm:gap-2">
              {available.map((k) => (
                <button key={k} type="button" onClick={() => { setList((l) => [...l, { p: k, h: "" }]); setFocus(list.length); }}
                  className="flex min-w-0 flex-col items-center gap-1 rounded-[14px] px-1 py-1 transition hover:bg-black/[.03] sm:px-1.5" title={PLATFORMS[k].name}>
                  <SocialIcon p={k} size={40} />
                  <span className="max-w-full truncate text-[10.5px] text-muted">{PLATFORMS[k].name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {(dirty || pending || state?.ok) && (
          <div className="flex items-center justify-between gap-3 border-t border-black/[.05] bg-[#fafaf8] px-4 py-2.5">
            <span className={`text-[12.5px] ${!dirty && state?.warn ? "text-danger" : "text-muted"}`}>{dirty ? "Unsaved changes" : state?.warn ?? "Saved"}</span>
            <button disabled={pending || !dirty} className="h-8 rounded-full bg-ink px-4 text-[13px] font-medium text-white transition hover:bg-black disabled:opacity-40">{pending ? "Saving…" : "Save"}</button>
          </div>
        )}
      </form>
    </section>
  );
}

/* ── 4. About + promises: a grouped list, label above each value ── */
type Details = { id: string; slug?: string; bio: string; city: string; motto?: string; category?: string; categoryLabel?: string; deliveryTime: string; deliveryAreas: string; paymentMethods: string; refundPolicy: string; instagram: string; tiktok: string; trade?: string };

function Row({ label, children, id }: { label: string; children: React.ReactNode; id?: string }) {
  return (
    <label id={id} className="block scroll-mt-28 px-4 py-3 focus-within:bg-[#fafaf8]">
      <span className="block text-[11.5px] font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}
const field = "mt-0.5 block w-full resize-none bg-transparent text-[15px] leading-snug text-ink outline-none placeholder:text-faint";
const group = "overflow-hidden rounded-[20px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)] divide-y divide-black/[.05]";

/** "Write it for me": from their own page (one tap), by improving what they wrote, or from a link/their words. */
function BioWriter({ linkId, onWrite, getCurrent }: { linkId: string; onWrite: (bio: string) => void; getCurrent: () => string }) {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState("");
  const [busy, setBusy] = useState<null | "page" | "improve" | "source">(null);
  const [msg, setMsg] = useState<string | null>(null);
  const run = async (mode: "page" | "improve" | "source") => {
    setBusy(mode); setMsg(null);
    const r = await writeBio({ linkId, mode, source: src, current: getCurrent() }).catch(() => ({ error: "Couldn't reach Knotfy. Try again." } as { bio?: string; error?: string }));
    setBusy(null);
    if (r.bio) { onWrite(r.bio); setOpen(false); setSrc(""); setMsg("Done. Check it, change anything you like, then tap Save changes."); }
    else setMsg(r.error ?? "Something went wrong.");
  };
  const chip = "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition disabled:opacity-50";
  return (
    <div className="px-4 py-3">
      <p className="text-[11.5px] font-medium text-muted">Let AI write your description</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={!!busy} onClick={() => run("page")} className={`${chip} bg-[#0b3d26] text-white`}>{busy === "page" ? "Reading your page…" : "✨ Write it from my page"}</button>
        <button type="button" disabled={!!busy} onClick={() => run("improve")} className={`${chip} bg-[#f1fbf5] text-[#0a7d48]`}>{busy === "improve" ? "Improving…" : "Improve what I wrote"}</button>
        <button type="button" disabled={!!busy} onClick={() => setOpen((o) => !o)} className={`${chip} bg-black/[.04] text-ink`}>From a link or my words</button>
      </div>
      {open && (
        <div className="mt-3 space-y-2">
          <textarea value={src} onChange={(e) => setSrc(e.target.value)} rows={3} maxLength={2000} autoFocus placeholder="Paste your Instagram or TikTok link, your bio or a few captions, or just describe what you sell" className="w-full resize-none rounded-[12px] bg-black/[.04] px-3 py-2.5 text-[14px] outline-none focus:bg-black/[.06]" />
          <button type="button" disabled={!!busy || src.trim().length < 3} onClick={() => run("source")} className="h-9 w-full rounded-full bg-ink text-[13.5px] font-semibold text-white disabled:opacity-50">{busy === "source" ? "Writing…" : "Write my description"}</button>
        </div>
      )}
      {msg && <p className="mt-2 text-[12.5px] text-muted">{msg}</p>}
    </div>
  );
}

export function DetailsForm({ link, mottoOn = false, startTrade = false }: { link: Details; mottoOn?: boolean; startTrade?: boolean }) {
  const [cat, setCat] = useState(link.category ?? "");
  const tr = parseTrade(link.trade);
  const [isTrade, setIsTrade] = useState(tr.on || startTrade);
  const formRef = useRef<HTMLFormElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(updateTrust, undefined);
  const [dirty, setDirty] = useState(startTrade && !tr.on); // opened from the trades announcement: ready to save
  const [sheet, setSheet] = useState(false);
  useEffect(() => { if (state?.ok) { setDirty(false); setDraft("fields", null); } }, [state]);
  useEffect(() => () => setDraft("fields", null), []);
  const track = (f: HTMLFormElement) => {
    setDirty(true);
    const out: Record<string, string> = {};
    for (const k of ["bio", "city", "motto", "deliveryTime", "deliveryAreas", "paymentMethods", "refundPolicy"]) { const v = new FormData(f).get(k); if (typeof v === "string") out[k] = v; }
    setDraft("fields", out);
  };
  return (
    <form ref={formRef} action={action} onSubmit={() => setSheet(true)} onChange={(e) => track(e.currentTarget)} className="space-y-6">
      <StatusSheet open={sheet} onClose={() => setSheet(false)}
        state={pending ? "working" : state?.error ? "error" : "success"}
        title={pending ? "Publishing your page…" : state?.error ? "There is a problem" : "We are live! 🎉"}
        body={pending ? "Performing a little internet magic." : state?.error ? state.error : "Your changes are published and buyers can see them now."}
        actions={state?.error ? [{ label: "Close" }, { label: "Try again", primary: true }] : [{ label: "Close" }, ...(link.slug ? [{ label: "View live", href: `/p/${link.slug}`, external: true, primary: true }] : [])]} />
      <input type="hidden" name="id" value={link.id} />
      <input type="hidden" name="instagram" value={link.instagram} /><input type="hidden" name="tiktok" value={link.tiktok} />
      <input type="hidden" name="tradeOn" value={isTrade ? "1" : "0"} />
      <section>
        <h2 className="mb-2 px-1 text-[13px] font-medium text-muted">What kind of business?</h2>
        <div className="grid grid-cols-2 gap-1 rounded-[18px] bg-black/[.045] p-1">
          {[[false, "I sell products", "Bags, clothes, food…"], [true, "I offer a trade or service", "Builder, plumber, painter…"]].map(([v, t, sub]) => (
            <button key={String(v)} type="button" onClick={() => { setIsTrade(v as boolean); setDirty(true); }} aria-pressed={isTrade === v}
              className={`rounded-[14px] px-3 py-2.5 text-left transition ${isTrade === v ? "bg-white shadow-[0_1px_3px_rgba(0,0,0,.12)]" : "text-muted"}`}>
              <span className="block text-[13.5px] font-semibold text-ink">{t as string}</span>
              <span className="block text-[11.5px] text-muted">{sub as string}</span>
            </button>
          ))}
        </div>
      </section>
      {isTrade && (
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-medium text-muted">Your trade</h2>
          <div className={group}>
            <Row label="Your trade"><input name="tradeName" maxLength={40} defaultValue={tr.trade} placeholder="Builder" className={field} /></Row>
            <Row label="Years of experience"><input name="tradeYears" type="number" inputMode="numeric" min={0} max={80} defaultValue={tr.years || ""} placeholder="12" className={field} /></Row>
            <Row label="Jobs finished so far"><input name="tradeJobs" type="number" inputMode="numeric" min={0} defaultValue={tr.jobs || ""} placeholder="38" className={field} /></Row>
            <Row label="When are you free?"><input name="tradeAvailable" maxLength={40} defaultValue={tr.available} placeholder="Available now, or Booked until 20 Jan" className={field} /></Row>
            <Row label="What you do (separate with commas)"><textarea name="tradeServices" rows={2} defaultValue={tr.services.join(", ")} placeholder="New buildings, Renovation, Roofing, POP ceilings" className={field} /></Row>
          </div>
          <p className="mt-2 px-1 text-[12px] leading-relaxed text-faint">Add photos and videos of finished jobs below as your projects. Name each one, like &quot;4-bed duplex, Enugu · 7 months&quot;.</p>
        </section>
      )}
      <section>
        <h2 className="mb-2 px-1 text-[13px] font-medium text-muted">About</h2>
        <div className={group}>
          {mottoOn && <Row id="guide-motto" label="Motto (a short line under your name)"><input name="motto" maxLength={60} defaultValue={link.motto ?? ""} placeholder="e.g. Beauty, lifestyle and more" className={field} /></Row>}
          <Row id="guide-category" label={isTrade ? "Category" : "What you sell"}>
            <select name="category" value={cat} onChange={(e) => setCat(e.target.value)} className={`${field} -ml-0.5 appearance-none`}>
              <option value="">Choose…</option>
              {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.key === "other" ? "Something else" : c.name}</option>)}
            </select>
            {cat === "other" && <input name="categoryLabel" maxLength={40} defaultValue={link.categoryLabel ?? ""} placeholder="What kind of business? e.g. Software developer" className={`${field} mt-2 border-t border-black/[.05] pt-2`} />}
          </Row>
          <div id="guide-bio" className="scroll-mt-28" />
          <BioWriter linkId={link.id} getCurrent={() => bioRef.current?.value ?? ""} onWrite={(b) => { if (bioRef.current) { bioRef.current.value = b; if (formRef.current) track(formRef.current); } }} />
          <Row label="Short bio"><textarea ref={bioRef} name="bio" rows={4} maxLength={280} defaultValue={link.bio} placeholder="Handmade leather bags. Every piece made to order in our Lagos studio." className={field} /></Row>
          <Row id="guide-city" label="City"><input name="city" defaultValue={link.city} placeholder="Lekki, Lagos" className={field} /></Row>
        </div>
      </section>
      <div id="guide-promises" className="scroll-mt-28" />
      <section>
        <h2 className="mb-2 px-1 text-[13px] font-medium text-muted">{isTrade ? "Your promises to clients" : "Your promises to buyers"}</h2>
        <div className={group}>
          <Row label={isTrade ? "How long jobs take" : "Delivery time"}><input name="deliveryTime" defaultValue={link.deliveryTime} placeholder={isTrade ? "A bungalow takes about 4 months" : "1–2 days in Lagos, 3–5 days elsewhere"} className={field} /></Row>
          <Row label={isTrade ? "Towns you work in" : "Delivers to"}><input name="deliveryAreas" defaultValue={link.deliveryAreas} placeholder={isTrade ? "Enugu, Nsukka, Awka" : "Nationwide via GIG Logistics"} className={field} /></Row>
          <Row label="Payment"><input name="paymentMethods" defaultValue={link.paymentMethods} placeholder={isTrade ? "Part payment to start, the rest at each stage" : "Bank transfer, pay on delivery in Lagos"} className={field} /></Row>
          <Row label={isTrade ? "Your guarantee" : "Refunds & returns"}><textarea name="refundPolicy" rows={2} maxLength={400} defaultValue={link.refundPolicy} placeholder={isTrade ? "Any crack or leak from my work in 6 months, I fix it free." : "Wrong or damaged item? Full refund or exchange within 3 days."} className={field} /></Row>
        </div>
        <p className="mt-2 px-1 text-[12px] leading-relaxed text-faint">Knotfy also shows facts you can&apos;t edit: time on Knotfy, how long you&apos;ve kept your number, and sales you&apos;ve logged.</p>
      </section>
      <div className={dirty || pending ? "sticky bottom-[76px] z-10 lg:bottom-4" : ""}>
        <button data-tour="save" disabled={pending || !dirty} className="h-12 w-full rounded-full bg-ink text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(0,0,0,.6)] transition hover:bg-black disabled:bg-transparent disabled:text-muted disabled:shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">
          {pending ? "Saving…" : dirty ? "Save changes" : state?.ok ? "Saved ✓" : "All changes saved"}
        </button>
      </div>
    </form>
  );
}

/* ── Live preview (laptop): the real public page in a phone frame. It follows unsaved edits as the
   seller makes them: the next version loads hidden behind the current one, then swaps in at the
   same scroll position, so there is no flicker. ── */
export function PreviewFrame(p: { src: string; version: string }) {
  // Only where it shows (wide screens). Phones used to load this whole hidden page too, again after every change.
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1280px)");
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide ? <PreviewFrames {...p} /> : null;
}
function PreviewFrames({ src, version }: { src: string; version: string }) {
  const draft = useDraft();
  const base = `${src}?v=${encodeURIComponent(version)}`;
  const want = draftUrl(base, draft);
  const editing = want !== base;
  // Two frames: the visible one, and the next version loading invisibly behind it.
  const [slots, setSlots] = useState<[string, string | null]>([want, null]);
  const [active, setActive] = useState(0);
  const refs = [useRef<HTMLIFrameElement>(null), useRef<HTMLIFrameElement>(null)];
  const current = slots[active];
  useEffect(() => {
    if (want === current) return;
    const t = setTimeout(() => setSlots((s) => { const n = [...s] as [string, string | null]; n[1 - active] = want; return n; }), 300);
    return () => clearTimeout(t);
  }, [want, current, active]);
  const frame = "absolute left-0 top-0 h-[769px] w-[361px] origin-top-left scale-[0.78] border-0";
  return (
    <div className="mx-auto w-[300px]">
      <div className="rounded-[44px] bg-[#0f1411] p-[10px] shadow-[0_30px_60px_-30px_rgba(0,0,0,.5)]">
        <div className="relative h-[600px] overflow-hidden rounded-[34px] bg-[#f7f7f5]">
          {slots.map((u, i) => u && (
            <iframe key={i} ref={refs[i]} src={u} title={i === active ? "Profile preview" : ""} aria-hidden={i !== active} tabIndex={i === active ? 0 : -1}
              className={`${frame} ${i === active ? "" : "invisible"}`}
              onLoad={(e) => {
                if (i === active) return;
                try { const y = refs[active].current?.contentWindow?.scrollY ?? 0; e.currentTarget.contentWindow?.scrollTo(0, y); } catch {}
                setActive(i);
              }} />
          ))}
        </div>
      </div>
      <p className="mt-3 text-center text-[12px] text-muted">{editing ? <><span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#f5a524] align-middle" />Your changes · not published yet</> : "Live preview · this is what buyers see"}</p>
    </div>
  );
}
