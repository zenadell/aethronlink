"use client";
import { useEffect, useRef, useState } from "react";
import { BannerPhoto, bannerLayers } from "./banner-photo";

/**
 * The banner as a short silent video, melting into the page exactly like the photo. The photo version (the clip's first
 * frame) is always there underneath: buyers see it at once, and keep it on data saver, slow networks, "reduce motion"
 * or a phone that won't autoplay. Only one video plays; the two blurred copies are tiny drawings of it, so it stays
 * light on phones. The file is loaded whole, after the page, so each restart is instant and nothing is fetched twice.
 */
export function BannerVideo({ id, src, x, y, light, dark, eager }: { id: string; src: string; x: number; y: number; light: boolean; dark: boolean; eager?: boolean }) {
  const root = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null);
  const soft = useRef<(HTMLCanvasElement | null)[]>([]);
  const [url, setUrl] = useState("");
  const [on, setOn] = useState(false);

  useEffect(() => {
    const net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (net?.saveData || /2g/.test(net?.effectiveType ?? "") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const stop = new AbortController();
    let made = "";
    const load = () => fetch(`/api/banner-video/${id}`, { signal: stop.signal })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error())))
      .then((b) => { if (!stop.signal.aborted) { made = URL.createObjectURL(b); setUrl(made); } })
      .catch(() => { /* the photo stays */ });
    if (document.readyState === "complete") load(); else window.addEventListener("load", load, { once: true, signal: stop.signal });
    return () => { stop.abort(); if (made) URL.revokeObjectURL(made); setUrl(""); setOn(false); };
  }, [id]);

  useEffect(() => {
    const v = video.current, box = root.current;
    if (!url || !v || !box) return;
    v.muted = true; // React doesn't write the attribute, and phones only autoplay silent videos
    let raf = 0, n = 0, seen = true;
    const paint = () => {
      raf = requestAnimationFrame(paint);
      if (n++ % 3 || v.readyState < 2) return; // about 20 times a second is plenty for a blur
      for (const c of soft.current) {
        if (!c) continue;
        if (c.width !== 96) { c.width = 96; c.height = Math.max(2, Math.round((96 * v.videoHeight) / v.videoWidth)); }
        c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
      }
      if (v.currentTime > 0 && !v.paused) setOn(true);
    };
    const go = () => { cancelAnimationFrame(raf); if (seen && !document.hidden) { v.play().catch(() => {}); paint(); } else v.pause(); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); });
    io.observe(box);
    document.addEventListener("visibilitychange", go);
    return () => { cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener("visibilitychange", go); };
  }, [url]);

  const layers = bannerLayers(x, y, dark);
  const show: React.CSSProperties = { opacity: on ? 1 : 0, transition: "opacity .5s ease" };
  return (
    <div ref={root} className="absolute inset-0">
      <BannerPhoto src={src} x={x} y={y} light={light} dark={dark} eager={eager} over={url ? layers.map(([, box], i) => i < 2
        ? <canvas key={i} ref={(el) => { soft.current[i] = el; }} className="absolute left-0 top-0 w-full max-w-none object-cover" style={{ ...box, ...show }} />
        : <video key={i} ref={video} src={url} muted loop playsInline autoPlay disablePictureInPicture tabIndex={-1} className="absolute left-0 top-0 w-full max-w-none object-cover" style={{ ...box, ...show }} />) : undefined} />
    </div>
  );
}
