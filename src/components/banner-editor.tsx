"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePhoto, uploadPhoto } from "@/app/dashboard/actions";
import { saveBanner } from "@/app/dashboard/profile/design-actions";
import { BANNER_FILLS, type BannerFill } from "@/lib/page-design";
import { Avatar } from "./avatar";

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

const FADE = "linear-gradient(180deg, #000 0%, #000 42%, rgba(0,0,0,.86) 56%, rgba(0,0,0,.5) 72%, rgba(0,0,0,.16) 88%, transparent 100%)";

/**
 * Profile → Banner (switch `banner`): the top of the seller's page, like TikTok. A photo the seller drags to choose
 * what shows, or a calm colour. The preview is drawn the way buyers see it: the band melting into the page.
 */
export function BannerEditor({ linkId, title, subtitle, logo, photo, init, themeFill, pageBg }: {
  linkId: string; title: string; subtitle: string; logo: string | null; photo: string | null;
  init: { bannerMode: "photo" | "color"; bannerFill: BannerFill; bannerX: number; bannerY: number; bannerLight: boolean };
  themeFill: string; pageBg: string;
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

  return (
    <section id="banner" className="scroll-mt-28 overflow-hidden rounded-[24px] bg-white shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)]">
      <div className="px-5 pt-5">
        <p className="text-[16px] font-semibold text-ink">Banner</p>
        <p className="mt-0.5 text-[13.5px] text-muted">The top of your page. A photo or a colour that melts into your page, so your name stands out.</p>
      </div>

      {/* the preview, as buyers see it */}
      <div className="relative mx-5 mt-4 overflow-hidden rounded-[20px] shadow-[0_0_0_1px_rgba(17,24,20,.07)]" style={{ background: pageBg }}>
        <div
          className={`relative h-[230px] touch-none select-none ${usePhoto ? "cursor-grab active:cursor-grabbing" : ""}`}
          style={{ maskImage: FADE, WebkitMaskImage: FADE }}
          onPointerDown={(e) => { if (!usePhoto) return; const r = e.currentTarget.getBoundingClientRect(); drag.current = { x: e.clientX, y: e.clientY, bx: b.bannerX, by: b.bannerY, w: r.width, h: r.height }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const d = drag.current; if (!d) return; const c = (v: number) => Math.round(Math.min(100, Math.max(0, v))); setB((v) => ({ ...v, bannerX: c(d.bx - ((e.clientX - d.x) / d.w) * 100), bannerY: c(d.by - ((e.clientY - d.y) / d.h) * 100) })); }}
          onPointerUp={() => { if (!drag.current) return; drag.current = null; save({ bannerX: b.bannerX, bannerY: b.bannerY }); }}
        >
          {usePhoto
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={`/api/photo/${photo}`} alt="" draggable={false} className="h-full w-full object-cover" style={{ objectPosition: `${b.bannerX}% ${b.bannerY}%` }} />
            : <div className="h-full w-full" style={{ background: fill }} />}
          {usePhoto && b.bannerLight && <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/30 to-transparent" />}
        </div>
        <div className="relative -mt-[88px] px-4 pb-4 text-center">
          <div className="mx-auto w-fit rounded-full p-[3px]" style={{ background: pageBg }}><Avatar name={title} src={logo ? `/api/photo/${logo}` : null} size={60} ring /></div>
          <p className="mt-1.5 text-[17px] font-semibold tracking-[-0.02em] text-[#111814]">{title}</p>
          <p className="text-[12px] text-[rgba(17,24,20,.55)]">{subtitle}</p>
        </div>
        {usePhoto && <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[11.5px] font-medium text-white backdrop-blur-md">Drag to choose what shows</span>}
      </div>

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f); }} />
          <button type="button" disabled={busy} onClick={() => file.current?.click()} className="h-10 rounded-full bg-ink px-4 text-[13.5px] font-semibold text-white disabled:opacity-60">{busy ? "Uploading…" : photo ? "Change photo" : "Add a banner photo"}</button>
          {photo && (
            <div className="flex rounded-full bg-black/[.05] p-1 text-[13px] font-medium">
              {(["photo", "color"] as const).map((m) => <button key={m} type="button" onClick={() => save({ bannerMode: m })} className={`h-8 rounded-full px-3.5 ${b.bannerMode === m ? "bg-white shadow-[0_1px_3px_rgba(0,0,0,.12)]" : "text-ink-2"}`}>{m === "photo" ? "Photo" : "Colour"}</button>)}
            </div>
          )}
          {photo && <form action={async (fd) => { await deletePhoto(fd); router.refresh(); }}><input type="hidden" name="id" value={photo} /><button className="h-10 px-2 text-[13px] text-muted underline-offset-2 hover:text-ink hover:underline">Remove photo</button></form>}
        </div>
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
