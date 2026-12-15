"use client";
import { useRef, useState, useTransition } from "react";
import { deletePhoto, uploadPhoto } from "@/app/dashboard/actions";
import { saveBanner } from "@/app/dashboard/profile/design-actions";
import { BANNER_FILLS, type BannerFill } from "@/lib/page-design";
import { Avatar } from "./avatar";
import { BannerColor, BannerPhoto } from "./banner-photo";
import { Camera, Spinner, Upload } from "./profile-editor";

/** The photo, resized in the browser (1600px long side), and whether its top strip is light (then the page adds a soft scrim). */
async function readBanner(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(im, 0, 0, c.width, c.height);
    const top = ctx.getImageData(0, 0, c.width, Math.max(1, Math.round(c.height * 0.15))).data;
    let sum = 0;
    for (let i = 0; i < top.length; i += 16) sum += 0.2126 * top[i] + 0.7152 * top[i + 1] + 0.0722 * top[i + 2];
    const light = sum / (top.length / 16) > 165;
    let q = 0.84, out = c.toDataURL("image/jpeg", q);
    while (out.length > 900_000 && q > 0.5) { q -= 0.08; out = c.toDataURL("image/jpeg", q); }
    return { data: out, light };
  } finally { URL.revokeObjectURL(url); }
}

/**
 * Profile → the top of the seller's page (switch `banner`), the only place to change it: the photo or colour across
 * the top, and the logo. It replaces the older cover card, so there is never a second picture to wonder about. It
 * starts as a calm colour; a photo is the seller's choice, new or one already on their page (copied, so editing the
 * gallery later never changes the top). Drawn the way buyers see it.
 */
export function PageTop({ linkId, title, subtitle, logo, photo, photos, init, themeFill, glows, pageBg, dark, previewHref }: {
  linkId: string; title: string; subtitle: string; logo: string | null; photo: string | null; photos: string[];
  init: { bannerMode: "photo" | "color"; bannerFill: BannerFill; bannerX: number; bannerY: number; bannerLight: boolean };
  themeFill: string; glows: Record<BannerFill, string>; pageBg: string; dark: boolean; previewHref: string;
}) {
  const [b, setB] = useState(init);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [moving, setMoving] = useState(false); // only then does a finger move the photo; otherwise it scrolls the page as usual
  const [, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; bx: number; by: number; w: number; h: number } | null>(null);
  // A photo tapped with none added yet opens the photo picker straight away.
  const choose = (m: "photo" | "color") => { if (m === "photo" && !photo) file.current?.click(); else if (m !== b.bannerMode) save({ bannerMode: m }); };
  const usePhoto = !!photo && b.bannerMode === "photo";
  const fill = b.bannerFill === "theme" ? themeFill : BANNER_FILLS[b.bannerFill].bg;

  const save = (next: Partial<typeof b>) => { const v = { ...b, ...next }; setB(v); setErr(""); start(async () => { const r = await saveBanner(linkId, next).catch(() => null); if (!r?.ok) setErr("That didn't save. Check your connection and try again."); }); };

  async function upload(f: File) {
    setBusy(true); setErr("");
    try {
      const { data, light } = await readBanner(f);
      const fd = new FormData();
      fd.set("linkId", linkId); fd.set("kind", "banner"); fd.set("image", data);
      const r = await uploadPhoto(undefined, fd);
      if (r?.error) { setErr(r.error); return; }
      await saveBanner(linkId, { bannerMode: "photo", bannerLight: light, bannerX: 50, bannerY: 50 });
      setB((v) => ({ ...v, bannerMode: "photo", bannerLight: light, bannerX: 50, bannerY: 50 }));
    } catch { setErr("That photo couldn't be read. Try a JPG or PNG."); }
    finally { setBusy(false); }
  }

  /** One of the photos already on the page becomes the banner. */
  async function pickPhoto(id: string) {
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/photo/${id}`);
      if (!r.ok) throw new Error();
      const blob = await r.blob();
      await upload(new File([blob], "banner.jpg", { type: blob.type }));
    } catch { setErr("That photo couldn't be opened. Try again, or upload it."); setBusy(false); }
  }

  return (
    <section id="banner" className="scroll-mt-28 overflow-hidden rounded-[24px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)]">
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f); }} />

      {/* the top of the page, as buyers see it */}
      <div className="relative" style={{ background: pageBg }}>
        <div
          className={`relative h-[300px] select-none overflow-hidden ${usePhoto && moving ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
          onPointerDown={(e) => { if (!usePhoto || !moving) return; const r = e.currentTarget.getBoundingClientRect(); drag.current = { x: e.clientX, y: e.clientY, bx: b.bannerX, by: b.bannerY, w: r.width, h: r.height }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const d = drag.current; if (!d) return; const c = (v: number) => Math.round(Math.min(100, Math.max(0, v))); setB((v) => ({ ...v, bannerX: c(d.bx - ((e.clientX - d.x) / d.w) * 100), bannerY: c(d.by - ((e.clientY - d.y) / d.h) * 100) })); }}
          onPointerUp={() => { const d = drag.current; drag.current = null; if (d && (d.bx !== b.bannerX || d.by !== b.bannerY)) save({ bannerX: b.bannerX, bannerY: b.bannerY }); }}
          onPointerCancel={() => { const d = drag.current; drag.current = null; if (d) setB((v) => ({ ...v, bannerX: d.bx, bannerY: d.by })); }}
        >
          {usePhoto ? <BannerPhoto src={`/api/photo/${photo}`} x={b.bannerX} y={b.bannerY} light={b.bannerLight} dark={dark} /> : <BannerColor fill={fill} glow={glows[b.bannerFill]} dark={dark} />}
          {busy && <div className="absolute inset-0 grid place-items-center bg-black/25 text-white"><Spinner /></div>}
        </div>
        {usePhoto && (
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2">
            <button type="button" aria-pressed={moving} onClick={() => setMoving(!moving)} className={`pointer-events-auto h-8 rounded-full px-3.5 text-[12.5px] font-semibold ${moving ? "bg-[#00c46a] text-[#04120a]" : "bg-black/60 text-white"}`}>{moving ? "Done" : "Move photo"}</button>
            {moving && <span className="rounded-full bg-black/80 px-3 py-1.5 text-[12px] text-white">Drag the photo</span>}
          </div>
        )}
        <a href={previewHref} target="_blank" className="absolute right-3 top-3 flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[12.5px] font-medium text-ink shadow-[0_1px_4px_rgba(0,0,0,.18)]">Preview ↗</a>
        <div className="pointer-events-none relative -mt-[152px] px-5 pb-5">
          <Upload linkId={linkId} kind="logo" render={(open, working) => (
            <button type="button" onClick={open} disabled={working} aria-label={logo ? "Change logo" : "Add logo"} className="pointer-events-auto relative block w-fit rounded-full p-[3px]" style={{ background: pageBg }}>
              <Avatar name={title} src={logo ? `/api/photo/${logo}` : null} size={76} />
              <span className="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08),0_2px_6px_rgba(0,0,0,.15)]">{working ? <Spinner /> : <Camera />}</span>
            </button>
          )} />
          <p className={`mt-2.5 text-[21px] font-semibold leading-tight tracking-[-0.03em] ${dark ? "text-white" : "text-[#111814]"}`}>{title}</p>
          <p className={`mt-0.5 text-[12.5px] ${dark ? "text-white/60" : "text-[rgba(17,24,20,.55)]"}`}>{subtitle}</p>
        </div>
      </div>

      <div className="space-y-4 border-t border-black/[.06] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[15px] font-semibold text-ink">Top of your page</p>
            <p className="mt-0.5 text-[12.5px] text-muted">A calm colour, or your own photo</p>
          </div>
          <div className="flex shrink-0 rounded-full bg-black/[.05] p-1 text-[13px] font-medium">
            {(["color", "photo"] as const).map((m) => { const on = (m === "photo") === usePhoto; return <button key={m} type="button" aria-pressed={on} disabled={busy} onClick={() => choose(m)} className={`h-9 rounded-full px-4 ${on ? "bg-white text-ink shadow-[0_1px_3px_rgba(0,0,0,.12)]" : "text-ink-2"}`}>{m === "photo" ? "Photo" : "Colour"}</button>; })}
          </div>
        </div>
        {!usePhoto && (
          <div className="flex flex-wrap gap-2.5">
            {(Object.keys(BANNER_FILLS) as BannerFill[]).map((k) => (
              <button key={k} type="button" onClick={() => save({ bannerFill: k })} aria-pressed={b.bannerFill === k} title={BANNER_FILLS[k].name} aria-label={BANNER_FILLS[k].name}
                className={`h-10 w-10 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)] ${b.bannerFill === k ? "ring-2 ring-ink ring-offset-2" : ""}`}
                style={{ background: k === "theme" ? themeFill : BANNER_FILLS[k].bg }} />
            ))}
          </div>
        )}
        {(usePhoto || (!photo && photos.length > 0)) && (
          <div>
            <p className="text-[12.5px] text-muted">{usePhoto ? "Use another photo" : "Or use one of your photos"}</p>
            <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
              <button type="button" disabled={busy} onClick={() => file.current?.click()} className="grid h-16 w-16 shrink-0 place-items-center rounded-[14px] text-[11px] font-medium text-ink-2 shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.1)] disabled:opacity-50"><span className="grid justify-items-center gap-1"><Camera />Upload</span></button>
              {photos.map((id, i) => (
                <button key={id} type="button" disabled={busy} onClick={() => pickPhoto(id)} aria-label={`Use photo ${i + 1} at the top of your page`} className="h-16 w-16 shrink-0 overflow-hidden rounded-[14px] shadow-[0_0_0_1px_rgba(17,24,20,.08)] disabled:opacity-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photo/${id}`} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
        {err && <p role="alert" className="text-[13px] font-medium text-[#c2410c]">{err}</p>}
        {(logo || usePhoto) && (
          <div className="flex gap-5 text-[12.5px] text-muted">
            {usePhoto && <form action={deletePhoto}><input type="hidden" name="id" value={photo!} /><button className="underline-offset-2 hover:text-ink hover:underline">Remove photo</button></form>}
            {logo && <form action={deletePhoto}><input type="hidden" name="id" value={logo} /><button className="underline-offset-2 hover:text-ink hover:underline">Remove logo</button></form>}
          </div>
        )}
      </div>
    </section>
  );
}
