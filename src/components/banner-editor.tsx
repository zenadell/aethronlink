"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePhoto, uploadPhoto } from "@/app/dashboard/actions";
import { saveBanner } from "@/app/dashboard/profile/design-actions";
import { BANNER_FILLS, type BannerFill } from "@/lib/page-design";
import { Avatar } from "./avatar";
import { BannerPhoto } from "./banner-photo";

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
 * Profile → Banner (switch `banner`): the top of the seller's page, like TikTok. A photo the seller drags to choose
 * what shows, or a calm colour. It starts as a colour; a photo is the seller's choice, new or one already on their
 * page (copied, so editing the gallery later never changes the banner). The preview is drawn the way buyers see it.
 */
export function BannerEditor({ linkId, title, subtitle, logo, photo, photos, init, themeFill, pageBg, dark }: {
  linkId: string; title: string; subtitle: string; logo: string | null; photo: string | null; photos: string[];
  init: { bannerMode: "photo" | "color"; bannerFill: BannerFill; bannerX: number; bannerY: number; bannerLight: boolean };
  themeFill: string; pageBg: string; dark: boolean;
}) {
  const router = useRouter();
  const [b, setB] = useState(init);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; bx: number; by: number; w: number; h: number } | null>(null);
  const usePhoto = !!photo && b.bannerMode === "photo";
  const fill = b.bannerFill === "theme" ? themeFill : BANNER_FILLS[b.bannerFill].bg;

  const save = (next: Partial<typeof b>) => { const v = { ...b, ...next }; setB(v); start(async () => { await saveBanner(linkId, next); router.refresh(); }); };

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
      router.refresh();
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
      <div className="px-5 pt-5">
        <p className="text-[16px] font-semibold text-ink">Banner</p>
        <p className="mt-0.5 text-[13.5px] text-muted">The top of your page. It starts as a calm colour. Prefer a photo? Add one and it melts into your page, like TikTok.</p>
      </div>

      {/* the preview, as buyers see it */}
      <div className="relative mx-5 mt-4 overflow-hidden rounded-[20px] shadow-[0_0_0_1px_rgba(17,24,20,.07)]" style={{ background: pageBg }}>
        <div
          className={`relative select-none overflow-hidden ${usePhoto ? "h-[300px] cursor-grab touch-none active:cursor-grabbing" : "h-[196px]"}`}
          onPointerDown={(e) => { if (!usePhoto) return; const r = e.currentTarget.getBoundingClientRect(); drag.current = { x: e.clientX, y: e.clientY, bx: b.bannerX, by: b.bannerY, w: r.width, h: r.height }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const d = drag.current; if (!d) return; const c = (v: number) => Math.round(Math.min(100, Math.max(0, v))); setB((v) => ({ ...v, bannerX: c(d.bx - ((e.clientX - d.x) / d.w) * 100), bannerY: c(d.by - ((e.clientY - d.y) / d.h) * 100) })); }}
          onPointerUp={() => { if (!drag.current) return; drag.current = null; save({ bannerX: b.bannerX, bannerY: b.bannerY }); }}
        >
          {usePhoto ? <BannerPhoto src={`/api/photo/${photo}`} x={b.bannerX} y={b.bannerY} light={b.bannerLight} dark={dark} /> : <div className="h-full w-full" style={{ background: fill }} />}
        </div>
        <div className={`pointer-events-none relative px-4 pb-5 ${usePhoto ? "-mt-[152px]" : "-mt-[48px]"}`}>
          <div className="w-fit rounded-full p-[3px]" style={{ background: pageBg }}><Avatar name={title} src={logo ? `/api/photo/${logo}` : null} size={68} /></div>
          <p className={`mt-2.5 text-[21px] font-semibold leading-tight tracking-[-0.03em] ${dark ? "text-white" : "text-[#111814]"}`}>{title}</p>
          <p className={`mt-0.5 text-[12.5px] ${dark ? "text-white/60" : "text-[rgba(17,24,20,.55)]"}`}>{subtitle}</p>
        </div>
        {usePhoto && <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[11.5px] font-medium text-white backdrop-blur-md">Drag to choose what shows</span>}
      </div>

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f); }} />
          <button type="button" disabled={busy} onClick={() => file.current?.click()} className="h-10 rounded-full bg-ink px-4 text-[13.5px] font-semibold text-white disabled:opacity-60">{busy ? "Adding…" : photo ? "Upload another" : "Upload a photo"}</button>
          {photo && (
            <div className="flex rounded-full bg-black/[.05] p-1 text-[13px] font-medium">
              {(["photo", "color"] as const).map((m) => <button key={m} type="button" onClick={() => save({ bannerMode: m })} className={`h-8 rounded-full px-3.5 ${b.bannerMode === m ? "bg-white shadow-[0_1px_3px_rgba(0,0,0,.12)]" : "text-ink-2"}`}>{m === "photo" ? "Photo" : "Colour"}</button>)}
            </div>
          )}
          {photo && <form action={async (fd) => { await deletePhoto(fd); router.refresh(); }}><input type="hidden" name="id" value={photo} /><button className="h-10 px-2 text-[13px] text-muted underline-offset-2 hover:text-ink hover:underline">Remove photo</button></form>}
        </div>
        {photos.length > 0 && (
          <div>
            <p className="text-[13px] font-medium text-ink-2">Or tap one of your photos</p>
            <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
              {photos.map((id, i) => (
                <button key={id} type="button" disabled={busy} onClick={() => pickPhoto(id)} aria-label={`Use photo ${i + 1} as your banner`} className="h-16 w-16 shrink-0 overflow-hidden rounded-[14px] shadow-[0_0_0_1px_rgba(17,24,20,.08)] transition active:scale-95 disabled:opacity-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photo/${id}`} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
        {err && <p role="alert" className="text-[13px] font-medium text-[#c2410c]">{err}</p>}
        {!usePhoto && (
          <div>
            <p className="text-[13px] font-medium text-ink-2">Colour</p>
            <div className="mt-2 flex flex-wrap gap-2.5">
              {(Object.keys(BANNER_FILLS) as BannerFill[]).map((k) => (
                <button key={k} type="button" onClick={() => save({ bannerFill: k })} aria-pressed={b.bannerFill === k} title={BANNER_FILLS[k].name} aria-label={BANNER_FILLS[k].name}
                  className={`h-10 w-10 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)] transition ${b.bannerFill === k ? "ring-2 ring-ink ring-offset-2" : ""}`}
                  style={{ background: k === "theme" ? themeFill : BANNER_FILLS[k].bg }} />
              ))}
            </div>
            <p className="mt-2 text-[12.5px] text-muted">{BANNER_FILLS[b.bannerFill].name}{b.bannerFill === "theme" ? ": follows the theme you pick in Page design." : ""}</p>
          </div>
        )}
      </div>
    </section>
  );
}
