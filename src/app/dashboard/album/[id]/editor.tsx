"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addAlbumPhoto, addAlbumVideo, editAlbumItem, removeAlbumItem, saveProject } from "@/app/dashboard/album-actions";
import { toJpeg } from "@/components/profile-editor";
import { ClipError, makeClip, openVideo } from "@/lib/banner-clip";
import { ALBUM_PHOTOS, ALBUM_VIDEO_BYTES, ALBUM_VIDEO_SECONDS } from "@/lib/album-limits";

type Item = { id: string; kind: "photo" | "video" | "before" | "after"; caption: string; day: string; hasPoster: boolean };
const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]";
const field = "w-full min-w-0 rounded-[12px] bg-black/[.04] px-3 text-[14.5px] outline-none placeholder:text-faint focus:bg-black/[.06]";
const src = (x: Item) => (x.kind === "video" ? `/api/album/${x.id}?poster` : `/api/album/${x.id}`);

function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />;
}

/** A hidden file input; `children` gets open(). */
function Picker({ accept, multiple, onFiles, children }: { accept: string; multiple?: boolean; onFiles: (f: File[]) => void; children: (open: () => void) => React.ReactNode }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={ref} type="file" accept={accept} multiple={multiple} className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) onFiles(f); }} />
      {children(() => ref.current?.click())}
    </>
  );
}

export function AlbumEditor({ photoId, what, story, took, items, trade }: { photoId: string; what: string; story: string; took: string; items: Item[]; trade: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null); // which part is working
  const [open, setOpen] = useState<string | null>(null); // the photo whose caption/date is open
  const [progress, setProgress] = useState(0);
  const photos = items.filter((x) => x.kind === "photo");
  const video = items.find((x) => x.kind === "video");
  const before = items.find((x) => x.kind === "before"), after = items.find((x) => x.kind === "after");

  async function addPhotos(files: File[], kind: "photo" | "before" | "after") {
    const room = kind === "photo" ? ALBUM_PHOTOS - photos.length : 1;
    const take = files.slice(0, Math.max(0, room));
    setBusy(kind); setNote("");
    let added = 0, err = "";
    for (const [i, f] of take.entries()) {
      if (take.length > 1) setNote(`Adding photo ${i + 1} of ${take.length}…`);
      const fd = new FormData();
      fd.set("photoId", photoId); fd.set("kind", kind);
      try { fd.set("image", await toJpeg(f, "photo")); } catch { err = "One photo couldn't be read. Try a JPG or PNG."; break; }
      const r = await addAlbumPhoto(fd).catch(() => ({ ok: false as const, error: "Couldn't upload. Check your connection." }));
      if (!r.ok) { err = r.error; break; }
      added++;
    }
    setBusy(null);
    const extra = files.length - take.length;
    setNote(err ? `${added ? `Added ${added}. ` : ""}${err}` : kind !== "photo" ? "Saved." : `Added ${added} photo${added === 1 ? "" : "s"}.${extra > 0 ? ` An album holds ${ALBUM_PHOTOS}, so ${extra} ${extra === 1 ? "wasn't" : "weren't"} added.` : ""}`);
    router.refresh();
  }

  async function addVideo(file: File) {
    setBusy("video"); setNote(""); setProgress(0);
    let url = "";
    try {
      const v = await openVideo(file);
      url = v.url;
      if (v.seconds > ALBUM_VIDEO_SECONDS + 0.5) setNote(`We'll use the first ${ALBUM_VIDEO_SECONDS} seconds. Keep this page open…`);
      else setNote("Preparing your video. Keep this page open…");
      const clip = await makeClip(url, v.seconds, 0, setProgress, { max: ALBUM_VIDEO_SECONDS, bytes: ALBUM_VIDEO_BYTES, loop: false });
      setNote("Checking and saving…");
      const fd = new FormData();
      fd.set("photoId", photoId); fd.set("video", clip.video, "project"); fd.set("poster", clip.poster); clip.frames.forEach((x) => fd.append("frame", x));
      const r = await addAlbumVideo(fd);
      setNote(r.ok ? "Video added. It plays without sound." : r.error);
      router.refresh();
    } catch (e) {
      setNote(e instanceof ClipError ? e.message : "That didn't save. Check your connection and try again.");
    } finally {
      if (url) URL.revokeObjectURL(url);
      setBusy(null);
    }
  }

  async function remove(id: string) {
    const fd = new FormData(); fd.set("id", id);
    await removeAlbumItem(fd);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <About photoId={photoId} what={what} story={story} took={took} trade={trade} />

      {trade && (
        <section className={card}>
          <p className="text-[16px] font-semibold text-ink">Before and after</p>
          <p className="mt-0.5 text-[13.5px] text-muted">Two photos from the same spot. Buyers drag a line across to compare.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {([["before", before], ["after", after]] as const).map(([k, x]) => (
              <Picker key={k} accept="image/*" onFiles={(f) => addPhotos(f, k)}>
                {(pick) => (
                  <div className="relative">
                    <button type="button" onClick={pick} disabled={!!busy} className="relative block aspect-[4/3] w-full overflow-hidden rounded-[16px] bg-black/[.04] text-muted shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.08)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {x ? <img src={src(x)} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-[13px] font-medium">{busy === k ? <Spinner /> : `+ ${k === "before" ? "Before" : "After"}`}</span>}
                      <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">{k}</span>
                    </button>
                    {x && <button type="button" onClick={() => remove(x.id)} aria-label={`Remove ${k} photo`} className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/55 text-white"><X /></button>}
                  </div>
                )}
              </Picker>
            ))}
          </div>
        </section>
      )}

      <section className={card}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[16px] font-semibold text-ink">Video</p>
          <span className="text-[12px] text-faint">Up to {ALBUM_VIDEO_SECONDS} seconds · no sound</span>
        </div>
        <p className="mt-0.5 text-[13.5px] text-muted">{trade ? "A quick walk through the finished work." : what === "listing" || what === "apartment" ? "A quick walk through the rooms." : "Show it from every side."}</p>
        <Picker accept="video/*" onFiles={(f) => addVideo(f[0])}>
          {(pick) => video ? (
            <div className="relative mt-4 overflow-hidden rounded-[16px] bg-black">
              <video src={`/api/album/${video.id}`} poster={src(video)} controls muted playsInline preload="none" className="aspect-video w-full object-contain" />
              <div className="flex gap-2 bg-white pt-3">
                <button type="button" onClick={pick} disabled={!!busy} className="h-9 rounded-full bg-black/[.05] px-4 text-[13px] font-medium text-ink">{busy === "video" ? `Preparing ${Math.round(progress * 100)}%` : "Replace"}</button>
                <button type="button" onClick={() => remove(video.id)} className="h-9 rounded-full px-3 text-[13px] text-muted hover:text-ink">Remove</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={pick} disabled={!!busy} className="mt-4 grid aspect-video w-full place-items-center rounded-[16px] bg-black/[.03] text-muted shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.08)]">
              {busy === "video" ? (
                <span className="w-2/3 text-center text-[13px]"><span className="block h-1.5 overflow-hidden rounded-full bg-black/[.06]"><span className="block h-full rounded-full bg-[#0a9f5c] transition-all" style={{ width: `${Math.round(progress * 100)}%` }} /></span><span className="mt-2 block">Preparing {Math.round(progress * 100)}%</span></span>
              ) : <span className="text-[13.5px] font-medium">+ Add a video</span>}
            </button>
          )}
        </Picker>
      </section>

      <section className={card}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[16px] font-semibold text-ink">Photos</p>
          <span className="text-[12px] text-faint">{photos.length} of {ALBUM_PHOTOS}</span>
        </div>
        <p className="mt-0.5 text-[13.5px] text-muted">{trade ? "Tap a photo to add a few words and the date. Dated photos become the Site Diary: the job, stage by stage." : "Tap a photo to add a few words."}</p>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((x) => (
            <div key={x.id} className="relative">
              <button type="button" onClick={() => setOpen(open === x.id ? null : x.id)} className={`block aspect-square w-full overflow-hidden rounded-[14px] bg-black/[.04] ${open === x.id ? "ring-2 ring-ink" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src(x)} alt={x.caption} className="h-full w-full object-cover" />
              </button>
              {(x.day || x.caption) && <span className="pointer-events-none absolute inset-x-1 bottom-1 truncate rounded-[8px] bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">{x.day ? shortDay(x.day) : x.caption}</span>}
            </div>
          ))}
          {photos.length < ALBUM_PHOTOS && (
            <Picker accept="image/*" multiple onFiles={(f) => addPhotos(f, "photo")}>
              {(pick) => (
                <button type="button" onClick={pick} disabled={!!busy} className="grid aspect-square w-full place-items-center rounded-[14px] text-muted shadow-[inset_0_0_0_1.5px_rgba(0,0,0,.1)] hover:text-ink">
                  {busy === "photo" ? <Spinner /> : <span className="text-center text-[12px] font-medium"><span className="mx-auto mb-1 grid h-7 w-7 place-items-center rounded-full bg-black/[.05] text-[16px] text-ink">+</span>Add photos</span>}
                </button>
              )}
            </Picker>
          )}
        </div>
        {open && photos.find((x) => x.id === open) && (
          <Details key={open} item={photos.find((x) => x.id === open)!} trade={trade} onDone={() => { setOpen(null); router.refresh(); }} onRemove={() => { const id = open; setOpen(null); remove(id); }} />
        )}
      </section>

      {note && <p role="status" className="px-1 text-[13.5px] text-ink-2">{note}</p>}
    </div>
  );
}

function About({ photoId, what, story, took, trade }: { photoId: string; what: string; story: string; took: string; trade: boolean }) {
  const [state, setState] = useState<"" | "saving" | "saved" | string>("");
  return (
    <form className={card} action={async (fd) => { setState("saving"); const r = await saveProject(fd); setState(r.ok ? "saved" : r.error); }}>
      <input type="hidden" name="photoId" value={photoId} />
      <p className="text-[16px] font-semibold text-ink">About this {what}</p>
      <textarea name="story" defaultValue={story} rows={4} maxLength={600} onChange={() => setState("")}
        placeholder={trade ? "What you did and for whom, e.g. A 4-bedroom duplex for a family in Independence Layout: foundation to roofing, POP ceilings and tiling." : "A few lines buyers should know."}
        className={`${field} mt-3 resize-none py-2.5 leading-relaxed`} />
      {trade && <input name="took" defaultValue={took} maxLength={40} onChange={() => setState("")} placeholder="How long it took, e.g. 6 weeks" className={`${field} mt-2 h-11`} />}
      <div className="mt-3 flex items-center justify-end gap-3">
        {state && state !== "saving" && <span className={`text-[13px] ${state === "saved" ? "text-[#0a9f5c]" : "text-red-600"}`}>{state === "saved" ? "Saved" : state}</span>}
        <button disabled={state === "saving"} className="h-10 rounded-full bg-ink px-5 text-[13.5px] font-medium text-white disabled:opacity-60">{state === "saving" ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}

function Details({ item, trade, onDone, onRemove }: { item: Item; trade: boolean; onDone: () => void; onRemove: () => void }) {
  const [saving, setSaving] = useState(false);
  return (
    <form className="mt-4 rounded-[16px] bg-black/[.03] p-3.5" action={async (fd) => { setSaving(true); await editAlbumItem(fd); setSaving(false); onDone(); }}>
      <input type="hidden" name="id" value={item.id} />
      <input name="caption" defaultValue={item.caption} maxLength={140} placeholder={trade ? "What's happening here, e.g. Roofing done" : "A few words (optional)"} className={`${field} h-11 bg-white`} />
      {trade && (
        <label className="mt-2 flex items-center gap-3 text-[13px] text-muted">
          <span className="shrink-0">Date</span>
          <input type="date" name="day" defaultValue={item.day} className={`${field} h-11 bg-white`} />
        </label>
      )}
      <div className="mt-3 flex items-center justify-between">
        <button type="button" onClick={onRemove} className="h-9 px-1 text-[13px] text-red-600">Remove photo</button>
        <div className="flex gap-2">
          <button type="button" onClick={onDone} className="h-9 rounded-full px-3 text-[13px] text-muted">Cancel</button>
          <button disabled={saving} className="h-9 rounded-full bg-ink px-4 text-[13px] font-medium text-white disabled:opacity-60">{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </form>
  );
}

function shortDay(day: string) {
  const m = day.match(/^\d{4}-(\d{2})-(\d{2})$/);
  return m ? `${Number(m[2])} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m[1]) - 1]}` : "";
}

function X() {
  return <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>;
}
