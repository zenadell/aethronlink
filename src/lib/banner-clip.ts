/**
 * Turns any phone video into a small, silent clip for the top of a seller's page, in the seller's own browser: the big
 * original never leaves their phone. The end of the clip is dissolved into its beginning while it is made, so the last
 * frame and the first frame are the same picture and it can loop for ever without a jump.
 * No video is ever refused for being "too busy": phones differ a lot in how well they squeeze a video, so if a try comes
 * out too big it is made again, a step smaller, until it fits.
 */
export const CLIP_SECONDS = 8;              // the longest finished clip
export const SOURCE_MB = 500;               // the biggest video a seller can pick
export const CLIP_BYTES = 3 * 1024 * 1024;   // the biggest finished clip (what buyers download)
const FADE = 1.1, MIN_SECONDS = 1;
/** Each try: the short side in pixels, the data rate, and the longest clip. The last ones fit on any phone. */
const TRIES = [
  { side: 720, rate: 1_700_000, seconds: CLIP_SECONDS },
  { side: 540, rate: 1_300_000, seconds: CLIP_SECONDS },
  { side: 400, rate: 900_000, seconds: CLIP_SECONDS },
  { side: 320, rate: 600_000, seconds: 6 },
  { side: 240, rate: 400_000, seconds: 4 },
];
const FPS = 30;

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
  if (v.duration < MIN_SECONDS) { URL.revokeObjectURL(url); throw new ClipError("That video is too short. Pick one of at least 1 second."); }
  return { url, seconds: v.duration };
}

export type Clip = { video: Blob; poster: string; frames: string[]; light: boolean };

/**
 * Makes the clip from `start`, smaller and smaller until it fits. Each try takes at most as long as the clip itself;
 * `onProgress` (0 to 1) keeps the seller company and never runs backwards.
 */
/** Banner clips loop silently (8 s, 3 MB). Project videos play once and may run longer: `{ max: 20, bytes: 5 MB, loop: false }`. */
export type ClipOpts = { max?: number; bytes?: number; loop?: boolean };

export async function makeClip(url: string, seconds: number, start: number, onProgress: (p: number) => void, opts: ClipOpts = {}): Promise<Clip> {
  const o = { max: opts.max ?? CLIP_SECONDS, bytes: opts.bytes ?? CLIP_BYTES, loop: opts.loop ?? true };
  let shown = 0;
  for (let i = 0; i < TRIES.length;) {
    const from = shown;
    const made = await attempt(url, seconds, start, { ...TRIES[i], seconds: Math.round((TRIES[i].seconds * o.max) / CLIP_SECONDS) }, o, (p) => { shown = Math.max(shown, from + (0.99 - from) * p); onProgress(shown); });
    if (typeof made !== "number") { onProgress(1); return made; }
    i += made > 2 ? 2 : 1; // far too big: skip a step, so the seller waits less
  }
  throw new ClipError("Your video couldn't be prepared. Try again, or pick another one.");
}

/** One try. When it came out (or is clearly going to come out) too big: how many times too big. */
async function attempt(url: string, seconds: number, start: number, size: (typeof TRIES)[number], o: Required<ClipOpts>, onProgress: (p: number) => void): Promise<Clip | number> {
  const type = typeof MediaRecorder === "undefined" ? undefined : TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  if (!type || !HTMLCanvasElement.prototype.captureStream) throw new ClipError("This browser can't prepare videos. Try Chrome or Safari.");
  const take = Math.min(seconds - start, size.seconds + (o.loop ? FADE : 0));
  const fade = o.loop ? Math.min(FADE, take / 4) : 0, out = take - fade;
  const LIMIT = o.bytes;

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
    const a = await open(start), b = o.loop ? await open(start + out) : a; // the clip itself, and (for a loop) its own ending to dissolve from
    const w = a.videoWidth, h = a.videoHeight;
    const k = Math.min(1, size.side / Math.min(w, h), (size.side * 16) / 9 / Math.max(w, h));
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

    // A few small stills along the way, for the safety check.
    const frames: string[] = [], mini = document.createElement("canvas");
    const mk = Math.min(1, 320 / Math.max(c.width, c.height));
    mini.width = Math.max(2, Math.round(c.width * mk)); mini.height = Math.max(2, Math.round(c.height * mk));
    const snap = () => { mini.getContext("2d")!.drawImage(c, 0, 0, mini.width, mini.height); frames.push(mini.toDataURL("image/jpeg", 0.7)); };

    const parts: Blob[] = [];
    let bytes = 0;
    rec = new MediaRecorder(c.captureStream(FPS), { mimeType: type, videoBitsPerSecond: size.rate });
    rec.ondataavailable = (e) => { if (e.data.size) { parts.push(e.data); bytes += e.data.size; } };
    const stopped = new Promise<void>((ok) => { rec!.onstop = () => ok(); });
    await Promise.all(o.loop ? [a.play(), b.play()] : [a.play()]);
    rec.start(500);
    const over = await new Promise<number>((ok, no) => {
      hidden.on = () => no(new ClipError("Keep this page open while your video is being prepared, then try again."));
      let last = -1, still = performance.now(), drawn = 0;
      const step = () => {
        const t = a.currentTime - start;
        if (t !== last) { last = t; still = performance.now(); } else if (performance.now() - still > 6000) return no(new ClipError("Your video stopped halfway. Try again, or pick a smaller one."));
        // Some phones draw 60 or 120 times a second; every extra picture only makes the clip bigger.
        const due = performance.now() - drawn >= 1000 / FPS - 4;
        if (!due && t < out && !a.ended) { raf = requestAnimationFrame(step); return; }
        drawn = performance.now();
        draw(a, 1);
        if (o.loop) { if (t < fade && !b.ended) draw(b, 1 - ease(Math.max(0, t) / fade)); else if (!b.paused) b.pause(); }
        onProgress(Math.min(1, Math.max(0, t / out)));
        if (frames.length < 5 && t >= (out * (frames.length + 0.5)) / 5) snap();
        const heading = ((bytes / Math.max(t, 0.5)) * out) / LIMIT;
        if (bytes > LIMIT || (t > 1.5 && t < out - 1 && heading > 1.35)) return ok(Math.max(1.01, heading)); // no need to wait for the end
        if (t >= out || a.ended) ok(0); else raf = requestAnimationFrame(step);
      };
      step();
    });
    rec.stop();
    await stopped;
    if (over) return over;
    const video = new Blob(parts, { type: type.split(";")[0] });
    if (!video.size) throw new ClipError("Your video couldn't be prepared. Try again, or pick another one.");
    if (video.size > LIMIT) return video.size / LIMIT;
    if (!frames.length) snap();
    return { video, poster, frames, light };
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
