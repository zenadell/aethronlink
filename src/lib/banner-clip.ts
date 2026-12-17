/**
 * Turns any phone video into a small, silent clip for the top of a seller's page, in the seller's own browser: the big
 * original never leaves their phone. The end of the clip is dissolved into its beginning while it is made, so the last
 * frame and the first frame are the same picture and it can loop for ever without a jump.
 */
export const CLIP_SECONDS = 8;              // the longest finished clip
export const SOURCE_MB = 150;               // the biggest video a seller can pick
export const CLIP_BYTES = 2.5 * 1024 * 1024; // the biggest finished clip (what buyers download)
const FADE = 1.1, LONG = 1280, SHORT = 720, BITRATE = 1_700_000;

export class ClipError extends Error {}
const TYPES = ["video/mp4;codecs=avc1.4D401F", "video/mp4;codecs=avc1.42E01F", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
const ease = (t: number) => t * t * (3 - 2 * t);
const once = (el: HTMLElement, ev: string, ms = 15000) => new Promise<void>((ok, no) => {
  const done = (f: () => void) => () => { clearTimeout(t); el.removeEventListener(ev, yes); el.removeEventListener("error", bad); f(); };
  const yes = done(ok), bad = done(() => no(new ClipError("unreadable")));
  const t = setTimeout(bad, ms);
  el.addEventListener(ev, yes); el.addEventListener("error", bad);
});

/** Opens the picked file and says how long it is. Throws a message the seller can act on. */
export async function openVideo(file: File) {
  if (file.type && !file.type.startsWith("video/")) throw new ClipError("That isn't a video. Pick an MP4 or MOV.");
  if (file.size > SOURCE_MB * 1024 * 1024) throw new ClipError(`That video is ${Math.round(file.size / 1048576)} MB. Pick one under ${SOURCE_MB} MB, or trim it first.`);
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
  try {
    if (v.readyState < 1) await once(v, "loadedmetadata");
    if (!v.videoWidth || !Number.isFinite(v.duration)) throw new Error();
  } catch { URL.revokeObjectURL(url); throw new ClipError("That video can't be opened here. Try another one, or save it as MP4."); }
  if (v.duration < 2) { URL.revokeObjectURL(url); throw new ClipError("That video is too short. Pick one of at least 2 seconds."); }
  return { url, seconds: v.duration };
}

/** Makes the clip from `start`. Takes about as long as the clip itself, so `onProgress` (0 to 1) keeps the seller company. */
export async function makeClip(url: string, seconds: number, start: number, onProgress: (p: number) => void): Promise<{ video: Blob; poster: string; light: boolean }> {
  const type = typeof MediaRecorder === "undefined" ? undefined : TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  if (!type || !HTMLCanvasElement.prototype.captureStream) throw new ClipError("This browser can't prepare videos. Try Chrome or Safari.");
  const take = Math.min(seconds - start, CLIP_SECONDS + FADE);
  const fade = Math.min(FADE, take / 4), out = take - fade;

  // Browsers only decode videos that are really on the page, so both sit there, too small to notice.
  const holder = document.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  holder.style.cssText = "position:fixed;right:0;bottom:0;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none;z-index:60";
  document.body.appendChild(holder);
  const open = async (at: number) => {
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    holder.appendChild(v);
    if (v.readyState < 2) await once(v, "loadeddata");
    v.currentTime = at + 0.001; await once(v, "seeked");
    return v;
  };
  let rec: MediaRecorder | null = null, raf = 0;
  const hidden = { on: () => {} };
  const onHide = () => { if (document.hidden) hidden.on(); };
  document.addEventListener("visibilitychange", onHide);
  try {
    const [a, b] = [await open(start), await open(start + out)]; // the clip itself, and its own ending to dissolve from
    const w = a.videoWidth, h = a.videoHeight;
    const k = Math.min(1, LONG / Math.max(w, h), SHORT / Math.min(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round((w * k) / 2) * 2; c.height = Math.round((h * k) / 2) * 2;
    const ctx = c.getContext("2d", { alpha: false })!;
    const draw = (v: HTMLVideoElement, alpha: number) => { ctx.globalAlpha = alpha; ctx.drawImage(v, 0, 0, c.width, c.height); };

    // The still shown until the clip has loaded is its very first frame, so the swap can't be seen.
    draw(b, 1);
    const top = ctx.getImageData(0, 0, c.width, Math.max(1, Math.round(c.height * 0.15))).data;
    let sum = 0;
    for (let i = 0; i < top.length; i += 16) sum += 0.2126 * top[i] + 0.7152 * top[i + 1] + 0.0722 * top[i + 2];
    const light = sum / (top.length / 16) > 165;
    let q = 0.84, poster = c.toDataURL("image/jpeg", q);
    while (poster.length > 600_000 && q > 0.5) { q -= 0.08; poster = c.toDataURL("image/jpeg", q); }

    const parts: Blob[] = [];
    rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: BITRATE });
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const stopped = new Promise<void>((ok) => { rec!.onstop = () => ok(); });
    await Promise.all([a.play(), b.play()]);
    rec.start();
    await new Promise<void>((ok, no) => {
      hidden.on = () => no(new ClipError("Keep this page open while your video is being prepared, then try again."));
      let last = -1, still = performance.now();
      const step = () => {
        const t = a.currentTime - start;
        if (t !== last) { last = t; still = performance.now(); } else if (performance.now() - still > 6000) return no(new ClipError("Your video stopped halfway. Try again, or pick a smaller one."));
        draw(a, 1);
        if (t < fade && !b.ended) draw(b, 1 - ease(Math.max(0, t) / fade)); else if (!b.paused) b.pause();
        onProgress(Math.min(1, Math.max(0, t / out)));
        if (t >= out || a.ended) ok(); else raf = requestAnimationFrame(step);
      };
      step();
    });
    rec.stop();
    await stopped;
    const video = new Blob(parts, { type: type.split(";")[0] });
    if (!video.size) throw new ClipError("Your video couldn't be prepared. Try again, or pick another one.");
    if (video.size > CLIP_BYTES) throw new ClipError("That video has too much going on to stay small. Pick a calmer or shorter one.");
    return { video, poster, light };
  } catch (e) {
    throw e instanceof ClipError && e.message !== "unreadable" ? e : new ClipError("Your video couldn't be prepared. Try again, or pick another one.");
  } finally {
    cancelAnimationFrame(raf);
    if (rec && rec.state !== "inactive") rec.stop();
    document.removeEventListener("visibilitychange", onHide);
    holder.querySelectorAll("video").forEach((v) => { v.pause(); v.removeAttribute("src"); v.load(); });
    holder.remove();
  }
}
