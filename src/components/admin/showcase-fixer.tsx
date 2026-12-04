"use client";
import { useEffect, useRef, useState } from "react";
import { fixApplyMap, fixBringBack, fixScreenHere, fixStatus, fixUseVersion, fixWithPainter, openFix, saveFixMap, type FixView } from "@/app/admin/posters/showcase/actions";
import type { MapItem, MapRole, Pt } from "@/lib/posters/design-map";

type Mark = { x0: number; y0: number; x1: number; y1: number };
const ROLE_NAME: Record<"keep" | "screen", string> = { keep: "Keep as it is", screen: "Knotfy screen" };

/**
 * Fix one area of a showcase poster at a time. Drag on the poster to mark an area, then: bring back
 * the original there, put the Knotfy page in a screen, or have the painter change only that area.
 * Nothing outside the marked area ever changes, so fixes can't drift.
 */
export function ShowcaseFixer({ id, onClose }: { id: string; onClose: () => void }) {
  const [v, setV] = useState<FixView | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string>("");
  const [mark, setMark] = useState<Mark | null>(null);
  const [remember, setRemember] = useState(true);
  const [ask, setAsk] = useState("");
  const [items, setItems] = useState<MapItem[]>([]);
  const [dirty, setDirty] = useState(false);
  const [original, setOriginal] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ kind: "mark"; x: number; y: number } | { kind: "corner"; item: string; c: number } | null>(null);

  const load = (next: FixView) => { setV(next); setItems(next.map); setDirty(false); };
  useEffect(() => { openFix(id).then(load).catch((e: Error) => setErr(e.message || "Couldn't open this poster.")); }, [id]);

  const run = async (label: string, fn: () => Promise<FixView>) => {
    setBusy(label); setErr("");
    try { load(await fn()); setMark(null); } catch (e) { setErr((e as Error).message || "That didn't work. Try again."); } finally { setBusy(""); }
  };

  const at = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1000, ((e.clientX - r.left) / r.width) * 1000)), y: Math.max(0, Math.min(1000, ((e.clientY - r.top) / r.height) * 1000)) };
  };
  const down = (e: React.PointerEvent) => {
    if (busy) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = at(e);
    const t = (e.target as Element).getAttribute("data-corner");
    if (t) { const [item, c] = t.split(":"); drag.current = { kind: "corner", item, c: Number(c) }; return; }
    drag.current = { kind: "mark", x: p.x, y: p.y };
    setMark({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const p = at(e);
    if (d.kind === "mark") setMark({ x0: d.x, y0: d.y, x1: p.x, y1: p.y });
    else {
      setItems((list) => list.map((it) => {
        if (it.id !== d.item || !it.corners) return it;
        const corners = it.corners.map((q, i) => (i === d.c ? [p.x, p.y] : q)) as [Pt, Pt, Pt, Pt];
        const xs = corners.map((q) => q[0]), ys = corners.map((q) => q[1]);
        return { ...it, corners, box: [Math.min(...ys), Math.min(...xs), Math.max(...ys), Math.max(...xs)] };
      }));
      setDirty(true);
    }
  };
  const up = () => {
    const d = drag.current; drag.current = null;
    if (d?.kind === "mark" && mark && (Math.abs(mark.x1 - mark.x0) < 8 || Math.abs(mark.y1 - mark.y0) < 8)) setMark(null);
  };

  const m = mark ? { x0: Math.min(mark.x0, mark.x1), y0: Math.min(mark.y0, mark.y1), x1: Math.max(mark.x0, mark.x1), y1: Math.max(mark.y0, mark.y1) } : null;
  const markBox = m ? [m.y0, m.x0, m.y1, m.x1] : null;

  const paint = async (area = markBox, words = ask) => {
    if (!area || !words.trim()) return;
    setBusy("painter"); setErr("");
    const r = await fixWithPainter(id, area, words).catch(() => ({ ok: false as const, error: "Lost connection. Try again." }));
    if (!r.ok) { setErr(r.error); setBusy(""); return; }
    for (let i = 0; i < 80; i++) {
      await new Promise((ok) => setTimeout(ok, 4000));
      const st = await fixStatus(id).catch(() => null);
      if (!st || st.state === "working") continue;
      if (st.state === "failed") { setErr(st.error); break; }
      load(await openFix(id)); setMark(null); setAsk(""); break;
    }
    setBusy("");
  };

  if (!v) return <div className="rounded-[22px] bg-white p-5 text-[13.5px] text-muted shadow-[0_0_0_1px_rgba(17,24,20,.07)]">{err || "Opening the poster…"}</div>;

  return (
    <div className="rounded-[22px] bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[16px] font-semibold">Fix one area</h3>
        <button type="button" onClick={onClose} className="text-[13px] font-medium text-muted underline">Done</button>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">Drag on the poster to mark an area. Only that area changes; every other pixel stays exactly as it is.</p>

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div ref={box} className="relative w-full select-none overflow-hidden rounded-[14px] bg-[#f4f4f1] shadow-[0_0_0_1px_rgba(0,0,0,.06)]" style={{ aspectRatio: `${v.width} / ${v.height}`, touchAction: "none" }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={original ? v.design : v.current} alt={original ? "The original design" : "The poster now"} draggable={false} className="absolute inset-0 h-full w-full object-fill" />
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
              {!original && items.filter((it) => it.role === "keep" || it.role === "screen").map((it) => it.role === "screen" && it.corners ? (
                <g key={it.id}>
                  <polygon points={it.corners.map((q) => q.join(",")).join(" ")} fill="rgba(37,99,235,.10)" stroke="#2563eb" strokeWidth={3} vectorEffect="non-scaling-stroke" />
                  {it.corners.map((q, i) => <circle key={i} data-corner={`${it.id}:${i}`} cx={q[0]} cy={q[1]} r={9} fill="#fff" stroke="#2563eb" strokeWidth={2} vectorEffect="non-scaling-stroke" style={{ cursor: "grab" }} />)}
                </g>
              ) : (
                <rect key={it.id} x={it.box[1]} y={it.box[0]} width={it.box[3] - it.box[1]} height={it.box[2] - it.box[0]} fill="none" stroke="#00a85a" strokeWidth={1.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
              ))}
              {m && <rect x={m.x0} y={m.y0} width={m.x1 - m.x0} height={m.y1 - m.y0} fill="rgba(17,24,20,.08)" stroke="#111814" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
            </svg>
            {busy === "painter" && <div className="absolute inset-x-3 bottom-3 rounded-full bg-black/75 px-4 py-2 text-center text-[12.5px] font-medium text-white">The painter is changing the marked area…</div>}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[12px] text-muted">
            <button type="button" onPointerDown={() => setOriginal(true)} onPointerUp={() => setOriginal(false)} onPointerLeave={() => setOriginal(false)} className="rounded-full bg-[#f5f5f2] px-3 py-1.5 font-medium text-ink-2">Hold to see the original</button>
            <span><span className="inline-block h-2 w-3 border border-dashed border-[#00a85a] align-middle" /> kept from the original</span>
            <span><span className="inline-block h-2 w-3 border border-[#2563eb] align-middle" /> Knotfy screen</span>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          {err && <p role="alert" className="rounded-2xl bg-[#fdecec] px-4 py-3 text-[13px] text-danger">{err}</p>}

          {(v.leftovers ?? []).length > 0 && v.canPaint && (v.leftovers ?? []).map((l) => {
            const pad = 15;
            const area = [Math.max(0, l.box[0] - pad), Math.max(0, l.box[1] - pad), Math.min(1000, l.box[2] + pad), Math.min(1000, l.box[3] + pad)];
            const words = "Remove this old logo completely. Leave only the background here, continuing it naturally.";
            return (
              <div key={l.box.join(",")} className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[#fff6e5] px-4 py-3">
                <p className="min-w-0 flex-1 text-[13px] text-ink-2"><span className="font-semibold text-ink">The design&apos;s old logo is still on the poster</span> ({l.label}). The painter should have removed it.</p>
                <button type="button" disabled={!!busy} onClick={() => { setMark({ x0: area[1], y0: area[0], x1: area[3], y1: area[2] }); setAsk(words); paint(area, words); }} className="h-9 rounded-full bg-ink px-4 text-[12.5px] font-semibold text-white disabled:opacity-50">Remove it</button>
              </div>
            );
          })}

          {markBox ? (
            <div className="space-y-3 rounded-[18px] bg-[#f7f7f4] p-4">
              <p className="text-[13.5px] font-semibold">The marked area</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!!busy} onClick={() => run("restore", () => fixBringBack(id, markBox, remember))} className="h-10 rounded-full bg-ink px-4 text-[13px] font-semibold text-white disabled:opacity-50">{busy === "restore" ? "Putting it back…" : "Bring back the original here"}</button>
                <button type="button" disabled={!!busy} onClick={() => run("screen", () => fixScreenHere(id, [[m!.x0, m!.y0], [m!.x1, m!.y0], [m!.x1, m!.y1], [m!.x0, m!.y1]]))} className="h-10 rounded-full bg-white px-4 text-[13px] font-semibold text-ink shadow-[0_0_0_1px_rgba(17,24,20,.14)] disabled:opacity-50">{busy === "screen" ? "Drawing it in…" : "Put the Knotfy page in this screen"}</button>
              </div>
              <label className="flex items-center gap-2 text-[12.5px] text-ink-2"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" /> Also keep this area as it is in future posters from this design</label>
              <p className="text-[11.5px] text-muted">Both are instant and free: our own code does them, not the painter.</p>
              <div className="border-t border-black/5 pt-3">
                <p className="text-[13.5px] font-semibold">Or have the painter change only this area</p>
                <textarea value={ask} onChange={(e) => setAsk(e.target.value)} rows={2} maxLength={600} placeholder="e.g. Remove the phone number here · Write 'Start your 7-day trial' on this button" className="mt-2 w-full resize-none rounded-2xl bg-white px-4 py-3 text-[16px] outline-none shadow-[0_0_0_1px_rgba(17,24,20,.1)] focus:shadow-[0_0_0_1.5px_var(--brand)] sm:text-[14px]" />
                <button type="button" disabled={!!busy || !ask.trim()} onClick={() => paint()} className="mt-2 h-10 rounded-full bg-brand px-5 text-[13px] font-semibold text-white disabled:opacity-50">{busy === "painter" ? "Painting… about a minute" : "Change only this area"}</button>
                <p className="mt-1.5 text-[11.5px] text-muted">Uses the painter (a small cost). Whatever it paints outside the marked area is thrown away.</p>
              </div>
            </div>
          ) : (
            <p className="rounded-[18px] bg-[#f7f7f4] px-4 py-3 text-[13px] text-ink-2">Mark an area on the poster to fix it.</p>
          )}

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[13.5px] font-semibold">What the system protects in this design</p>
              <span className="text-[11.5px] text-muted">{v.mapBy === "admin" ? "corrected by you" : "found by the AI"}</span>
            </div>
            {items.some((it) => it.role === "keep" || it.role === "screen") ? (
              <ul className="mt-2 divide-y divide-black/5 rounded-[16px] bg-[#f7f7f4]">
                {items.filter((it) => it.role === "keep" || it.role === "screen").map((it) => (
                  <li key={it.id} className="flex items-center gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-[13px]">{it.label}</span>
                    <select value={it.role} aria-label={`What to do with ${it.label}`} onChange={(e) => { const role = e.target.value as MapRole; setItems((l) => l.map((x) => x.id === it.id ? { ...x, role, corners: role === "screen" ? x.corners ?? [[x.box[1], x.box[0]], [x.box[3], x.box[0]], [x.box[3], x.box[2]], [x.box[1], x.box[2]]] : x.corners } : x)); setDirty(true); }} className="h-8 rounded-full bg-white px-2 text-[12.5px] shadow-[0_0_0_1px_rgba(17,24,20,.1)]">
                      {(Object.keys(ROLE_NAME) as ("keep" | "screen")[]).map((r) => <option key={r} value={r}>{ROLE_NAME[r]}</option>)}
                    </select>
                    <button type="button" aria-label={`Stop protecting ${it.label}`} onClick={() => { setItems((l) => l.filter((x) => x.id !== it.id)); setDirty(true); }} className="h-8 rounded-full px-2 text-[12.5px] text-danger">Remove</button>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-[12.5px] text-muted">Nothing yet. Mark an area and press “Bring back the original here” to protect it.</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {dirty && <button type="button" disabled={!!busy} onClick={() => run("map", () => saveFixMap(id, items))} className="h-9 rounded-full bg-ink px-4 text-[12.5px] font-semibold text-white disabled:opacity-50">{busy === "map" ? "Saving…" : "Save these changes"}</button>}
              <button type="button" disabled={!!busy || dirty || !items.some((it) => it.role === "keep" || it.role === "screen")} onClick={() => run("apply", () => fixApplyMap(id))} className="h-9 rounded-full bg-white px-4 text-[12.5px] font-semibold text-ink shadow-[0_0_0_1px_rgba(17,24,20,.14)] disabled:opacity-40">{busy === "apply" ? "Working…" : "Apply to this poster now"}</button>
            </div>
            {dirty && <p className="mt-1 text-[11.5px] text-muted">Drag a blue corner to fit a screen exactly. Save, then apply.</p>}
          </div>

          <div>
            <p className="text-[13.5px] font-semibold">Versions</p>
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {[...v.versions].reverse().map((r) => (
                <button key={r.version} type="button" disabled={!!busy || r.current || !v.canPaint} onClick={() => run("version", () => fixUseVersion(id, r.version))} title={r.note} className={`w-[84px] shrink-0 rounded-[12px] p-1 text-left ${r.current ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-[0_0_0_1px_rgba(17,24,20,.1)]"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.image} alt={`Version ${r.version}`} className="w-full rounded-[8px]" style={{ aspectRatio: `${v.width} / ${v.height}`, objectFit: "cover" }} />
                  <span className="block truncate px-0.5 pt-1 text-[10.5px] text-muted">{r.current ? "Showing now" : `v${r.version} · use`}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
