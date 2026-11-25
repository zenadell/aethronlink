"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Share a poster to WhatsApp, Status, Instagram, Telegram, X…
 * Apps like WhatsApp drop the picture when a share carries text too, so this shares the picture
 * ONLY and copies the caption first ("paste it when you post"). The file is fetched in advance so
 * the phone's share sheet opens straight away on tap (phones refuse it after a slow wait).
 * Where a browser can't share pictures, the poster downloads instead.
 */
export function ShareImage({ src, filename, caption, className, label = "Share" }: { src: string; filename: string; caption?: string; className?: string; label?: string }) {
  const file = useRef<File | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    file.current = null;
    fetch(src).then((r) => r.blob()).then((b) => { if (alive) file.current = new File([b], filename, { type: b.type || "image/png" }); }).catch(() => {});
    return () => { alive = false; };
  }, [src, filename]);
  const go = async () => {
    setNote(null);
    if (caption) navigator.clipboard?.writeText(caption).catch(() => {});
    let f = file.current;
    if (!f) { setBusy(true); try { const b = await fetch(src).then((r) => r.blob()); f = new File([b], filename, { type: b.type || "image/png" }); file.current = f; } catch { setBusy(false); setNote("Couldn't get the poster. Try again."); return; } setBusy(false); }
    try {
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f] });
        if (caption) setNote("Caption copied: paste it under the poster before you post.");
        return;
      }
    } catch (e) { if ((e as Error)?.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = filename; a.click();
    setNote(caption ? "Poster saved and caption copied. Post the poster, then paste the caption." : "Poster saved to your device.");
  };
  return (
    <div className="contents">
      <button type="button" onClick={go} disabled={busy} className={className}>{busy ? "Getting it ready…" : label}</button>
      {note && <p className="basis-full text-[12.5px] text-muted">{note}</p>}
    </div>
  );
}
