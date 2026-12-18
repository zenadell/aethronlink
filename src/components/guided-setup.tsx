"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { createGuided, uploadPhoto } from "@/app/dashboard/actions";
import { suggestFromPhotos } from "@/app/dashboard/setup-actions";
import { CATEGORIES, categoryName } from "@/lib/categories";
import { fmtMoney } from "@/lib/money";
import { CountrySelect } from "./country-select";
import { CategoryIcon } from "./category-icon";
import { SetupPagePreview, SetupPreviewToggle, type SetupPreviewData } from "./setup-page-preview";

/**
 * First-page setup, one question at a time, in the order a seller thinks about it:
 * name → WhatsApp → about the business → profile picture and cover → products (the AI names them from
 * the photos and writes the description, using what it now knows about the business). About 2 minutes.
 */
type Shot = { key: string; full: string; thumb: string; name: string; price: string };
const STEPS = ["name", "phone", "about", "images", "products"] as const;
type Step = (typeof STEPS)[number] | "saving";

const toSlug = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "").slice(0, 30);

async function resize(file: File, max: number, quality: number, square = false) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    if (square) {
      const s = Math.min(im.naturalWidth, im.naturalHeight);
      c.width = c.height = max;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, max, max);
      ctx.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, max, max);
    } else {
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      ctx.drawImage(im, 0, 0, c.width, c.height);
    }
    let q = quality, out = c.toDataURL("image/jpeg", q);
    while (out.length > 800_000 && q > 0.5) { q -= 0.08; out = c.toDataURL("image/jpeg", q); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

export function GuidedSetup({ initialSlug, defaultCountry, currency, firstName }: { initialSlug?: string; defaultCountry: string; currency: string; firstName: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("name");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState(initialSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!initialSlug);
  const [editSlug, setEditSlug] = useState(false);
  const [slugOk, setSlugOk] = useState<null | { ok: boolean; reason: string | null }>(null);
  const [country, setCountry] = useState(defaultCountry);
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("");
  const [isTrade, setIsTrade] = useState(false);
  const [tradeName, setTradeName] = useState("");
  const [customType, setCustomType] = useState("");
  const [city, setCity] = useState("");
  const [about, setAbout] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [reading, setReading] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [bio, setBio] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const asked = useRef("");
  const file = useRef<HTMLInputElement>(null);
  const logoIn = useRef<HTMLInputElement>(null);
  const coverIn = useRef<HTMLInputElement>(null);
  const sym = fmtMoney(0, currency).replace(/[\d.,\s]/g, "");

  useEffect(() => { if (!slugTouched) setSlug(toSlug(title)); }, [title, slugTouched]);
  useEffect(() => {
    setSlugOk(null);
    if (slug.length < 3) return;
    const t = setTimeout(async () => { try { setSlugOk(await (await fetch(`/api/slug?s=${encodeURIComponent(slug)}`)).json()); } catch {} }, 350);
    return () => clearTimeout(t);
  }, [slug]);

  const phoneOk = useMemo(() => { const p = parsePhoneNumberFromString(phone, country as CountryCode); return p?.isValid() ? p.formatInternational() : null; }, [phone, country]);
  const idx = step === "saving" ? STEPS.length : STEPS.indexOf(step);
  const kind = category === "other" ? customType.trim() : category ? categoryName(category) : "";

  async function addFiles(list: FileList | null) {
    if (!list?.length) return;
    setReading(true);
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/")).slice(0, 6 - shots.length);
    const made: Shot[] = [];
    for (const f of picked) {
      try { made.push({ key: `${f.name}-${f.size}-${Math.random()}`, full: await resize(f, 1080, 0.84), thumb: await resize(f, 512, 0.7), name: "", price: "" }); } catch { /* unreadable image */ }
    }
    setShots((s) => [...s, ...made]);
    setReading(false);
  }

  // On the products step, ask the AI once per set of photos: product names + the description.
  useEffect(() => {
    if (step !== "products" || (!shots.length && !about.trim())) return;
    const sig = `${shots.map((s) => s.key).join("|")}#${about}`;
    if (asked.current === sig) return;
    asked.current = sig;
    setThinking(true);
    suggestFromPhotos({ business: title, city, images: shots.map((s) => s.thumb), about, category: kind })
      .then((r) => {
        if (!r) return;
        if (r.bio && !bio) setBio(r.bio);
        setShots((list) => list.map((s, i) => (s.name ? s : { ...s, name: r.names[i] ?? "" })));
      })
      .catch(() => null)
      .finally(() => setThinking(false));
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  async function finish() {
    setError(null);
    setStep("saving");
    setProgress("Creating your page…");
    const fd = new FormData();
    fd.set("title", title.trim()); fd.set("slug", slug); fd.set("country", country); fd.set("primaryPhone", phone);
    fd.set("message", ""); fd.set("category", category); fd.set("categoryLabel", customType); fd.set("city", city); fd.set("bio", bio);
    if (isTrade) fd.set("trade", JSON.stringify({ on: true, trade: tradeName.trim() }));
    const r = await createGuided(fd).catch(() => ({ error: "We couldn't reach Knotfy. Check your connection and try again." } as Awaited<ReturnType<typeof createGuided>>));
    if (!r.linkId) {
      setError(r.error ?? "Something went wrong.");
      setStep(r.field === "phone" ? "phone" : r.field === "name" ? "name" : "products");
      return;
    }
    const send = async (image: string, k: "logo" | "photo", extra: Record<string, string> = {}) => {
      const p = new FormData();
      p.set("linkId", r.linkId!); p.set("kind", k); p.set("image", image);
      for (const [a, b] of Object.entries(extra)) p.set(a, b);
      await uploadPhoto(undefined, p).catch(() => null); // anything that fails can be added later in Profile
    };
    if (logo) { setProgress("Adding your profile picture…"); await send(logo, "logo"); }
    if (cover) { setProgress("Adding your cover…"); await send(cover, "photo", { first: "1" }); }
    for (let i = 0; i < shots.length; i++) {
      setProgress(`Adding your products (${i + 1} of ${shots.length})…`);
      await send(shots[i].full, "photo", { name: shots[i].name, price: shots[i].price });
    }
    setProgress("Done! Opening your page…");
    router.push(r.next ?? "/dashboard");
  }

  const canNext = step === "name" ? title.trim().length >= 2 && slug.length >= 3 && slugOk?.ok === true
    : step === "phone" ? !!phoneOk
    : step === "about" ? (isTrade ? tradeName.trim().length >= 2 : !!category && (category !== "other" || customType.trim().length >= 2))
    : step === "products" ? !reading && !thinking
    : true;
  const next = () => { setError(null); if (step === "products") void finish(); else setStep(STEPS[idx + 1]); };
  const back = () => { setError(null); if (idx > 0) setStep(STEPS[idx - 1]); };

  const field = "h-14 w-full rounded-[16px] bg-white px-4 text-[17px] outline-none shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.1)] focus:shadow-[inset_0_0_0_2px_#0a9f5c] placeholder:text-black/30";
  const h1 = "text-[28px] font-semibold leading-tight tracking-[-0.02em]";
  const label = "mt-8 text-[13.5px] font-medium text-black/50";
  const preview: SetupPreviewData = {
    title, kind, city, about, bio, writing: thinking && !bio, logo, cover, phone: phoneOk, currency, focus: step,
    products: shots.map((s) => ({ key: s.key, thumb: s.thumb, name: s.name, price: s.price })),
  };
  const nextLabel = step === "products" ? (thinking ? "Looking at your photos…" : "Create my page") : step === "images" && !logo && !cover ? "Skip for now" : "Continue";

  return (
    <div className="mx-auto w-full max-w-[560px] pb-52 xl:grid xl:max-w-[908px] xl:grid-cols-[560px_300px] xl:gap-12">
     <div className="min-w-0">
      <div className="flex items-center gap-3">
        {idx > 0 && step !== "saving" ? (
          <button type="button" onClick={back} aria-label="Back" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,.07)]">←</button>
        ) : <span className="h-9 w-0" />}
        <div className="flex flex-1 gap-1.5">
          {STEPS.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= idx ? "bg-[#0a9f5c]" : "bg-black/10"}`} />)}
        </div>
      </div>
      {step !== "saving" && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[13px] text-black/45">Step {idx + 1} of {STEPS.length} · about 2 minutes</p>
          <div className="xl:hidden"><SetupPreviewToggle {...preview} /></div>
        </div>
      )}

      {step === "name" && (
        <section className="mt-6">
          <h1 className={h1}>{firstName ? `Hi ${firstName}! ` : ""}What&apos;s your business called?</h1>
          <p className="mt-2 text-[15px] text-black/55">The name buyers know you by.</p>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="e.g. Amaka Bags" className={`${field} mt-5`} />
          <div className="mt-3 rounded-[14px] bg-black/[.035] px-4 py-3 text-[14px]">
            <span className="text-black/50">Your link: </span>
            {editSlug ? (
              <span className="inline-flex items-center"><span className="text-black/50">knotfy.com/</span><input value={slug} onChange={(e) => { setSlugTouched(true); setSlug(toSlug(e.target.value)); }} className="w-36 bg-transparent font-semibold outline-none" /></span>
            ) : (
              <><b className="font-semibold">knotfy.com/{slug || "yourname"}</b> <button type="button" onClick={() => setEditSlug(true)} className="ml-1 text-[13px] font-medium text-[#0a9f5c]">Change</button></>
            )}
            {slug.length >= 3 && slugOk && <p className={`mt-1 text-[13px] ${slugOk.ok ? "text-[#0a9f5c]" : "text-red-600"}`}>{slugOk.ok ? "✓ Available" : `${slugOk.reason ?? "Not available"}. Tap Change to pick another.`}</p>}
          </div>
        </section>
      )}

      {step === "phone" && (
        <section className="mt-6">
          <h1 className={h1}>Your WhatsApp number</h1>
          <p className="mt-2 text-[15px] text-black/55">Buyers tap &ldquo;Order on WhatsApp&rdquo; on your page and chat with you here.</p>
          <div className="mt-5 space-y-3">
            <CountrySelect value={country} onChange={setCountry} />
            <input autoFocus inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 123 4567" className={field} />
            {phone && <p className={`text-[13px] ${phoneOk ? "text-[#0a9f5c]" : "text-black/45"}`}>{phoneOk ? `✓ ${phoneOk}` : "Keep typing your full number"}</p>}
          </div>
        </section>
      )}

      {step === "about" && (
        <section className="mt-6">
          <h1 className={h1}>About your business</h1>
          <p className="mt-2 text-[15px] text-black/55">So we can describe you well and show you in the right place.</p>
          <div className="mt-7 grid grid-cols-2 gap-1.5 rounded-[20px] bg-black/[.05] p-1.5">
            {([[false, "I sell products", "Bags, clothes, food…"], [true, "I offer a trade or service", "Builder, plumber, painter…"]] as const).map(([v, t, sub]) => (
              <button key={String(v)} type="button" aria-pressed={isTrade === v} onClick={() => { setIsTrade(v); if (v) setCategory("services"); else if (category === "services") setCategory(""); }}
                className={`rounded-[15px] px-3.5 py-3.5 text-left transition ${isTrade === v ? "bg-white shadow-[0_1px_3px_rgba(0,0,0,.12)]" : "text-black/55"}`}>
                <span className="block text-[13.5px] font-semibold text-ink">{t}</span>
                <span className="block text-[11.5px] text-black/50">{sub}</span>
              </button>
            ))}
          </div>
          {isTrade ? (<>
            <p className={label}>What&apos;s your trade?</p>
            <input value={tradeName} onChange={(e) => setTradeName(e.target.value)} maxLength={40} placeholder="e.g. Builder, Plumber, Electrician" className={`${field} mt-2 h-12 text-[15.5px]`} />
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-black/50">Your page will show your projects, experience and a Request a quote button. You can add the rest later in Profile.</p>
          </>) : (<>
          <p className={label}>What do you sell?</p>
          <div role="radiogroup" aria-label="What you sell" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CATEGORIES.map((c) => {
              const on = category === c.key;
              const name = c.key === "other" ? "Something else" : c.name;
              return (
                <button type="button" role="radio" aria-checked={on} key={c.key} onClick={() => setCategory(c.key)}
                  className={`relative flex min-h-[92px] flex-col items-start justify-between rounded-[18px] p-3 text-left transition active:scale-[.98] ${on ? "bg-[#0b3d26] text-white shadow-[0_14px_30px_-14px_rgba(5,60,38,.8)]" : "bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.07)]"}`}>
                  <CategoryIcon category={c.key} on={on} size={40} />
                  <span className="text-[13.5px] font-semibold leading-tight">{name}</span>
                  {on && <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-[#00c46a] text-[11px] font-bold text-[#06140c]">✓</span>}
                </button>
              );
            })}
          </div>
          {category === "other" && (
            <input autoFocus value={customType} onChange={(e) => setCustomType(e.target.value)} maxLength={40} placeholder="What kind of business? e.g. Software developer" className={`${field} mt-3 h-12 text-[15.5px]`} />
          )}
          </>)}
          <p className={label}>Where are you based?</p>
          <input value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} placeholder="e.g. Lekki, Lagos" className={`${field} mt-2 h-12 text-[15.5px]`} />
          <p className={label}>{isTrade ? "In a few words, what work do you do?" : "In a few words, what do you sell?"} <span className="font-normal text-black/35">(optional)</span></p>
          <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={2} maxLength={300} placeholder={isTrade ? "e.g. I build houses and duplexes, from foundation to roofing" : "e.g. Handmade leather bags and totes, made to order"} className="mt-2 w-full resize-none rounded-[16px] bg-white px-4 py-3 text-[15.5px] leading-relaxed outline-none shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.1)] focus:shadow-[inset_0_0_0_2px_#0a9f5c]" />
          <p className="mt-1.5 text-[12.5px] text-black/40">We&apos;ll use this to write your page&apos;s description for you.</p>
        </section>
      )}

      {step === "images" && (
        <section className="mt-6">
          <h1 className={h1}>Your profile picture and cover</h1>
          <p className="mt-2 text-[15px] text-black/55">Your logo or a clear photo of you, and a cover photo that shows your business at its best. Pages with both get more trust.</p>
          <input ref={logoIn} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setLogo(await resize(f, 400, 0.88, true)); }} />
          <input ref={coverIn} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setCover(await resize(f, 1080, 0.84)); }} />
          <div className="mt-5 overflow-hidden rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.07)]">
            <button type="button" onClick={() => coverIn.current?.click()} className="relative grid h-[150px] w-full place-items-center bg-[#f1f1ee] text-[13.5px] font-medium text-black/55">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {cover ? <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <span>+ Add a cover photo</span>}
              {cover && <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2.5 py-1 text-[12px] text-white">Change</span>}
            </button>
            <div className="flex items-center gap-3 px-4 pb-4">
              <button type="button" onClick={() => logoIn.current?.click()} className="relative z-10 -mt-9 grid h-[76px] w-[76px] shrink-0 place-items-center overflow-hidden rounded-full bg-white text-[11.5px] font-medium text-black/50 shadow-[0_0_0_4px_#fff,0_0_0_5px_rgba(0,0,0,.08)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : <span className="text-center leading-tight">+ Profile<br />picture</span>}
              </button>
              <div className="min-w-0 pt-2">
                <p className="truncate text-[16px] font-semibold">{title || "Your business"}</p>
                <p className="truncate text-[13px] text-black/50">{[kind, city].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
          </div>
          <p className="mt-4 text-[13px] text-black/45">Don&apos;t have them right now? Skip, and add them later in Profile.</p>
        </section>
      )}

      {step === "products" && (
        <section className="mt-6">
          <h1 className={h1}>Add your products</h1>
          <p className="mt-2 text-[15px] text-black/55">{thinking ? "Looking at your photos…" : "Up to 6 photos. We name each one for you; you add the prices."}</p>
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; asked.current = ""; }} />
          <div className="mt-5 space-y-2.5">
            {shots.map((s, i) => (
              <div key={s.key} className="flex gap-3 rounded-[18px] bg-white p-2.5 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.thumb} alt="" className="h-[76px] w-[76px] shrink-0 rounded-[12px] object-cover" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <input value={s.name} onChange={(e) => setShots((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} maxLength={60}
                    placeholder={thinking ? "Thinking…" : "Product name"} className={`h-9 w-full min-w-0 rounded-[10px] bg-black/[.04] px-2.5 text-[14.5px] outline-none ${thinking && !s.name ? "animate-pulse" : ""}`} />
                  <div className="flex items-center rounded-[10px] bg-black/[.04]">
                    <span className="pl-2.5 text-[14px] text-black/45">{sym}</span>
                    <input inputMode="decimal" value={s.price} onChange={(e) => setShots((l) => l.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} placeholder="Price" className="h-9 w-0 min-w-0 flex-1 bg-transparent px-2 text-[14.5px] outline-none" />
                  </div>
                </div>
                <button type="button" aria-label="Remove" onClick={() => setShots((l) => l.filter((x) => x.key !== s.key))} className="self-start px-1 text-[15px] text-black/35">✕</button>
              </div>
            ))}
            {shots.length < 6 && (
              <button type="button" onClick={() => file.current?.click()} disabled={reading} className="flex h-16 w-full items-center justify-center gap-2 rounded-[18px] bg-white text-[14.5px] font-semibold text-ink shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.12)]">
                {reading ? "Adding…" : <><span className="grid h-7 w-7 place-items-center rounded-full bg-[#0a9f5c] text-[17px] leading-none text-white">+</span>{shots.length ? "Add more photos" : "Add product photos"}</>}
              </button>
            )}
          </div>
          <p className={label}>Your page&apos;s description</p>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={280} placeholder={thinking ? "Writing your description…" : "e.g. Amaka Bags makes handmade leather bags and totes in Lekki, Lagos. Order on WhatsApp."} className="mt-2 w-full resize-none rounded-[16px] bg-white px-4 py-3 text-[15.5px] leading-relaxed outline-none shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.1)] focus:shadow-[inset_0_0_0_2px_#0a9f5c]" />
          <p className="mt-1.5 text-[12.5px] text-black/40">Written for you from your photos and words. Change anything you like.</p>
        </section>
      )}

      {step === "saving" && (
        <section className="mt-16 text-center">
          <span className="mx-auto block h-10 w-10 animate-spin rounded-full border-[3px] border-black/10 border-t-[#0a9f5c]" />
          <p className="mt-5 text-[18px] font-semibold">{progress}</p>
          <p className="mt-1 text-[14px] text-black/50">knotfy.com/{slug}</p>
        </section>
      )}

      {error && step !== "saving" && <p className="mt-4 rounded-[14px] bg-red-50 px-4 py-3 text-[14px] text-red-700">{error}</p>}
     </div>

      {/* Laptop: the page being built, beside the questions, like the full form. */}
      <aside className="hidden xl:block">
        <div className="sticky top-10">
          <p className="mb-3 text-[13px] font-medium text-black/50">Your page, as you build it</p>
          <SetupPagePreview {...preview} />
        </div>
      </aside>

      {step !== "saving" && (
        <div data-action-bar className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+64px)] z-30 px-4 pb-3 pt-6 lg:bottom-0 lg:pl-[256px]" style={{ background: "linear-gradient(to top, var(--background, #f6f6f4) 60%, transparent)" }}>
          <div className="mx-auto max-w-[560px] xl:max-w-[908px]">
           <div className="xl:w-[560px]">
            <button type="button" disabled={!canNext} onClick={next} className="h-14 w-full rounded-full bg-[#111] text-[16px] font-semibold text-white transition disabled:opacity-35">{nextLabel}</button>
            {step === "name" && <p className="mt-2 text-center text-[12.5px] text-black/40">Prefer one long form? <Link href="/dashboard/links/new?classic=1" className="underline">Use the full form</Link></p>}
           </div>
          </div>
        </div>
      )}
    </div>
  );
}
