"use client";
import { useEffect, useRef, useState } from "react";
import { SIZES, type Layer, type PosterDoc, type SizeKey } from "@/lib/posters/schema";

/** Renders a document through /api/poster (the same Satori renderer as the final PNG), debounced. */
export function usePosterImage(doc: PosterDoc | null, size: SizeKey | undefined, scale = 0.5, delay = 220) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const key = doc ? JSON.stringify({ doc, size, scale }) : "";
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!key) return;
    const ctrl = new AbortController();
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/poster", { method: "POST", headers: { "Content-Type": "application/json" }, body: key, signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const next = URL.createObjectURL(await res.blob());
        if (last.current) URL.revokeObjectURL(last.current);
        last.current = next;
        setUrl(next); setError(false);
      } catch (e) { if ((e as Error).name !== "AbortError") setError(true); }
      finally { if (!ctrl.signal.aborted) setBusy(false); }
    }, delay);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [key, delay]);
  useEffect(() => () => { if (last.current) URL.revokeObjectURL(last.current); }, []);
  return { url, busy, error };
}

/** Downloads a full-size PNG of a document. */
export async function downloadPoster(doc: PosterDoc, size: SizeKey, name = "knotfy-poster") {
  const res = await fetch("/api/poster", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doc, size, scale: 1 }) });
  if (!res.ok) throw new Error("render failed");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url; a.download = `${name}.png`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

type Props = {
  doc: PosterDoc; size?: SizeKey; scale?: number; className?: string;
  /** Editing: show layer boxes, select on tap, drag to move, corner to resize. */
  selected?: string | null; onSelect?: (id: string | null) => void; onBox?: (id: string, box: Partial<Pick<Layer, "x" | "y" | "w" | "h">>) => void;
};

export function PosterView({ doc, size, scale = 0.5, className = "", selected, onSelect, onBox }: Props) {
  const s = size ?? doc.size;
  const { url, busy, error } = usePosterImage(doc, s, scale);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; mode: "move" | "size"; sx: number; sy: number; box: { x: number; y: number; w: number; h: number } } | null>(null);
  const editing = !!onSelect;

  const down = (e: React.PointerEvent, l: Layer, mode: "move" | "size") => {
    e.stopPropagation();
    onSelect?.(l.id);
    if (!onBox) return;
    drag.current = { id: l.id, mode, sx: e.clientX, sy: e.clientY, box: { x: l.x, y: l.y, w: l.w, h: l.h } };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; const el = ref.current;
    if (!d || !el || !onBox) return;
    const r = el.getBoundingClientRect();
    const dx = ((e.clientX - d.sx) / r.width) * 100, dy = ((e.clientY - d.sy) / r.height) * 100;
    const round = (n: number) => Math.round(n * 10) / 10;
    if (d.mode === "move") onBox(d.id, { x: round(d.box.x + dx), y: round(d.box.y + dy) });
    else onBox(d.id, { w: round(Math.max(2, d.box.w + dx)), h: round(Math.max(2, d.box.h + dy)) });
  };

  return (
    <div ref={ref} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerDown={() => editing && onSelect?.(null)}
      className={`relative w-full ${onBox ? "touch-none" : ""} select-none overflow-hidden rounded-[14px] bg-[#efece6] shadow-[0_0_0_1px_rgba(17,24,20,.07)] ${className}`} style={{ aspectRatio: `${SIZES[s].w} / ${SIZES[s].h}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="Poster preview" className="absolute inset-0 h-full w-full" draggable={false} />}
      {!url && !error && <div className="skel absolute inset-0 !rounded-none" />}
      {error && <p className="absolute inset-x-0 top-1/2 text-center text-[12.5px] text-muted">Preview failed. Change something to retry.</p>}
      {busy && url && <span className="absolute right-2 top-2 h-2 w-2 animate-pulse rounded-full bg-brand" aria-label="Updating" />}
      {editing && doc.layers.map((l) => l.type === "background" || l.hidden ? null : (
        <div key={l.id} onPointerDown={(e) => down(e, l, "move")} title={l.name}
          className={`absolute cursor-move ${selected === l.id ? "z-10 outline outline-2 outline-[#0a84ff]" : "outline-dashed outline-1 outline-transparent hover:outline-[#0a84ff]/60"}`}
          style={{ left: `${l.x}%`, top: `${l.y}%`, width: `${l.w}%`, height: `${l.h}%` }}>
          {selected === l.id && onBox && <span onPointerDown={(e) => down(e, l, "size")} className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-full border-2 border-white bg-[#0a84ff] shadow" />}
        </div>
      ))}
    </div>
  );
}
