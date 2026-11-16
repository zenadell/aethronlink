"use client";
import { useActionState, useRef, useState } from "react";
import { updatePreview, type FormState } from "@/app/dashboard/actions";
import { Button, Label, inputCls } from "./ui";

const W = 1200, H = 630;

/** Cover-crops any image or video frame into a 1200×630 JPEG (the size WhatsApp and Instagram expect). */
function toCard(src: CanvasImageSource, sw: number, sh: number) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const s = Math.max(W / sw, H / sh);
  const dw = sw * s, dh = sh * s;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  let q = 0.85, out = c.toDataURL("image/jpeg", q);
  while (out.length > 600_000 && q > 0.5) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
  return out;
}

type Props = { id: string; title: string; host: string; slug: string; hasImage: boolean; imageUrl: string; previewTitle: string; previewText: string; bio: string };

export function PreviewEditor(p: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePreview, undefined);
  const [img, setImg] = useState<string | null>(null); // new image (data URL), not yet saved
  const [removed, setRemoved] = useState(false);
  const [video, setVideo] = useState<{ url: string; dur: number } | null>(null);
  const [t, setT] = useState(p.previewTitle);
  const [d, setD] = useState(p.previewText);
  const fileRef = useRef<HTMLInputElement>(null);
  const vidRef = useRef<HTMLVideoElement>(null);

  async function pick(file?: File | null) {
    if (!file) return;
    setRemoved(false);
    if (file.type.startsWith("video/")) {
      const url = URL.createObjectURL(file);
      setVideo({ url, dur: 0 });
      return;
    }
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { setImg(toCard(im, im.naturalWidth, im.naturalHeight)); URL.revokeObjectURL(url); setVideo(null); };
    im.src = url;
  }
  function grabFrame() {
    const v = vidRef.current;
    if (v && v.videoWidth) setImg(toCard(v, v.videoWidth, v.videoHeight));
  }

  const shown = removed ? null : img ?? (p.hasImage ? p.imageUrl : null);
  const title = t || p.title;
  const desc = d || p.bio || `Tap to chat with ${p.title} on WhatsApp`;
  const url = `${p.host}/${p.slug}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={p.id} />
        <input type="hidden" name="image" value={removed ? "remove" : img ?? ""} />

        <div>
          <Label hint="photo or video">Preview picture</Label>
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.1)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.2)]">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v14H4zM4 16l4.5-4.5L13 16M13 14l2.5-2.5L20 16" /></svg>
              {shown ? "Change" : "Upload photo or video"}
            </button>
            {shown && <button type="button" onClick={() => { setImg(null); setVideo(null); setRemoved(true); }} className="h-11 rounded-full px-4 text-[14px] text-muted hover:bg-black/[.04] hover:text-ink">Use the automatic card</button>}
          </div>
          <p className="mt-2 text-[12.5px] text-muted">Your best product photo works best. We crop it to the shape WhatsApp uses.</p>
        </div>

        {video && (
          <div className="rounded-2xl bg-white p-3 shadow-[0_0_0_1px_rgba(0,0,0,.08)]">
            <video ref={vidRef} src={video.url} muted playsInline controls preload="auto" className="w-full rounded-xl" onLoadedData={grabFrame} onSeeked={grabFrame} />
            <p className="mt-2 text-[12.5px] text-muted">Pause on the frame you like. WhatsApp shows a picture, not a playing video, so we use that frame.</p>
          </div>
        )}

        <div>
          <Label htmlFor="pv-t" hint={`${t.length}/70`}>Headline</Label>
          <input id="pv-t" name="previewTitle" maxLength={70} value={t} onChange={(e) => setT(e.target.value)} placeholder={p.title} className={inputCls} />
        </div>
        <div>
          <Label htmlFor="pv-d" hint={`${d.length}/160`}>One line about your offer</Label>
          <textarea id="pv-d" name="previewText" rows={2} maxLength={160} value={d} onChange={(e) => setD(e.target.value)} placeholder="New ankara gowns in stock. Delivery across Lagos in 24 hours." className={`${inputCls} h-auto resize-none py-3`} />
        </div>
        {state?.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
        {state?.ok && <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-ink">{state.ok}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save preview"}</Button>
          <p className="text-[12px] text-faint">WhatsApp remembers a preview for a while, so changes show on links you share after saving.</p>
        </div>
      </form>

      {/* Live mock: how it looks inside a WhatsApp chat */}
      <div>
        <p className="mb-2 text-[12.5px] font-medium text-muted">How it looks on WhatsApp</p>
        <div className="rounded-[26px] bg-[#efeae2] p-4 shadow-[inset_0_0_0_1px_rgba(0,0,0,.05)]">
          <div className="ml-auto max-w-[300px] overflow-hidden rounded-[14px] rounded-br-[4px] bg-[#d9fdd3] p-1 shadow-[0_1px_1px_rgba(0,0,0,.1)]">
            <div className="overflow-hidden rounded-[10px] bg-[#cfe9c9]">
              <div className="relative aspect-[1200/630] w-full bg-[#e2efe0]">
                {shown
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={shown} alt="" className="h-full w-full object-cover" />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={`${p.imageUrl.split("?")[0]}?auto=1&t=${encodeURIComponent(title)}`} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="px-2.5 py-2">
                <p className="line-clamp-1 text-[13.5px] font-semibold text-[#111b21]">{title}</p>
                <p className="line-clamp-2 text-[12px] leading-snug text-[#54656f]">{desc}</p>
                <p className="mt-0.5 text-[11px] text-[#8696a0]">{p.host}</p>
              </div>
            </div>
            <p className="px-2 pb-1 pt-1.5 text-[13.5px] text-[#027eb5] underline-offset-2">https://{url}</p>
            <p className="px-2 pb-0.5 text-right text-[10.5px] text-[#667781]">9:41 ✓✓</p>
          </div>
        </div>
      </div>
    </div>
  );
}
