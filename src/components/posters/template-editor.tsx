"use client";
import { useCallback, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteTemplate, rebuildAsOriginal, redraftTemplate, saveTemplate, setTemplateLive, type TemplateMeta } from "@/app/admin/posters/actions";
import {
  ALIGNS, CATEGORIES, FONT_IDS, fontLabel, FONTS, isGoogleFont, MASKS, newId, normalizeLayer, resolveColor, ROLE_LABEL, ROLES, SHAPES, SIZE_KEYS, SIZES, snapWeight,
  type Color, type Layer, type PosterDoc, type SizeKey, type Swatch,
} from "@/lib/posters/schema";
import { PosterView } from "./poster-view";
import { inputCls } from "../ui";

type Props = { id: string; initialDoc: PosterDoc; initialMeta: TemplateMeta; status: "draft" | "live"; licenceConfirmed: boolean; notes: string; hasSource: boolean };
const small = "h-9 w-full rounded-[10px] bg-white px-2.5 text-[13px] shadow-[0_0_0_1px_rgba(0,0,0,.1)] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)]";
const TYPE_ICON: Record<Layer["type"], string> = { background: "▦", text: "T", shape: "◆", image: "▣", qr: "▩", patch: "✦" };

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="mb-1 block text-[11.5px] font-medium text-muted">{label}</span>{children}</label>;
}

function ColorField({ label, value, palette, onChange, allowNone }: { label: string; value: Color; palette: Swatch[]; onChange: (c: Color) => void; allowNone?: boolean }) {
  const hex = resolveColor(value, palette, "#000000");
  return (
    <Field label={label}>
      <div className="flex flex-wrap items-center gap-1.5">
        {palette.map((s) => (
          <button key={s.id} type="button" title={s.name} onClick={() => onChange(`$${s.id}`)} className={`h-7 w-7 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,.15)] ${value === `$${s.id}` ? "ring-2 ring-[#0a84ff] ring-offset-2" : ""}`} style={{ background: s.hex }} />
        ))}
        <input type="color" aria-label={`${label} custom colour`} value={hex === "transparent" ? "#ffffff" : hex} onChange={(e) => onChange(e.target.value)} className="h-7 w-9 cursor-pointer rounded-md bg-transparent" />
        {allowNone && <button type="button" onClick={() => onChange("")} className={`rounded-full px-2 py-1 text-[11.5px] ${!value || value === "transparent" ? "bg-ink text-white" : "bg-black/[.05] text-muted"}`}>None</button>}
      </div>
    </Field>
  );
}

export function TemplateEditor(p: Props) {
  const router = useRouter();
  const [doc, setDoc] = useState(p.initialDoc);
  const [meta, setMeta] = useState(p.initialMeta);
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState<SizeKey>(p.initialDoc.size);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [notes, setNotes] = useState(p.notes);
  const [busy, start] = useTransition();
  const history = useRef<PosterDoc[]>([]);
  const lastPush = useRef<{ key: string; at: number }>({ key: "", at: 0 });

  const commit = useCallback((next: PosterDoc, key = "") => {
    const now = Date.now();
    // Coalesce rapid changes to the same thing (dragging, typing) into one undo step.
    if (!(key && key === lastPush.current.key && now - lastPush.current.at < 800)) history.current = [...history.current.slice(-49), doc];
    lastPush.current = { key, at: now };
    setDoc(next); setDirty(true); setMsg(null);
  }, [doc]);
  const undo = () => { const prev = history.current.pop(); if (prev) { setDoc(prev); setDirty(true); } };
  const update = (id: string, patch: Record<string, unknown>, key = "") => commit({ ...doc, layers: doc.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as Layer) : l)) }, key ? `${id}:${key}` : "");
  const layer = doc.layers.find((l) => l.id === sel) ?? null;
  const ordered = [...doc.layers].reverse(); // top first, like design tools

  const move = (id: string, dir: 1 | -1) => {
    const i = doc.layers.findIndex((l) => l.id === id), j = i + dir;
    if (i < 1 || j < 1 || j >= doc.layers.length) return;
    const layers = [...doc.layers]; [layers[i], layers[j]] = [layers[j], layers[i]];
    commit({ ...doc, layers });
  };
  const addLayer = (type: "text" | "shape" | "image") => {
    const l = normalizeLayer(type === "text" ? { type, id: newId("t"), name: "New text", role: "tagline", text: "New text", x: 20, y: 45, w: 60, h: 8, size: 44, align: "center", color: doc.palette[1] ? `$${doc.palette[1].id}` : "#111111" }
      : type === "shape" ? { type, id: newId("s"), name: "New shape", shape: "rect", x: 35, y: 40, w: 30, h: 20, radius: 24, fill: doc.palette[2] ? `$${doc.palette[2].id}` : "#0a9f5c" }
      : { type, id: newId("p"), name: "Photo", role: "product_photo", x: 25, y: 25, w: 50, h: 40, mask: "rounded" })!;
    commit({ ...doc, layers: [...doc.layers, l] }); setSel(l.id);
  };
  const remove = (id: string) => { commit({ ...doc, layers: doc.layers.filter((l) => l.id !== id || l.type === "background") }); setSel(null); };

  const save = () => start(async () => {
    const r = await saveTemplate(p.id, doc, meta);
    setMsg(r.ok ? { tone: "ok", text: "Saved." } : { tone: "err", text: r.error ?? "Couldn't save." });
    if (r.ok) { setDirty(false); router.refresh(); }
  });
  const goLive = (live: boolean) => start(async () => {
    const s = await saveTemplate(p.id, doc, meta);
    if (!s.ok) { setMsg({ tone: "err", text: s.error ?? "Couldn't save." }); return; }
    const r = await setTemplateLive(p.id, live, confirm);
    setMsg(r.ok ? { tone: "ok", text: live ? "Approved. Sellers can use it now." : "Unpublished." } : { tone: "err", text: r.error ?? "Couldn't update." });
    if (r.ok) { setDirty(false); router.refresh(); }
  });
  const rebuild = () => start(async () => {
    const r = await rebuildAsOriginal(p.id, doc);
    if (r.ok && r.doc) { history.current.push(doc); setDoc(r.doc); setNotes(r.notes ?? ""); setMeta((m) => ({ ...m, mode: "reference" })); setMsg({ tone: "ok", text: "Rebuilt as an original. Review the changes below." }); router.refresh(); }
  });
  const redraft = () => start(async () => {
    const r = await redraftTemplate(p.id);
    if (r.ok) { setMsg({ tone: "ok", text: "Redrafted from the source image." }); router.refresh(); window.location.reload(); } else setMsg({ tone: "err", text: r.error ?? "Couldn't redraft." });
  });
  const del = () => { if (window.confirm("Delete this template? Sellers' saved posters keep working.")) start(async () => { await deleteTemplate(p.id); router.push("/admin/posters"); }); };

  const L = layer as (Layer & Record<string, unknown>) | null;
  const licensed = meta.mode === "licensed";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href="/admin/posters" className="text-[13px] text-muted hover:text-ink">← Poster templates</Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="truncate text-[26px] font-semibold tracking-[-0.03em]">{meta.name || "Untitled design"}</h1>
            <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${p.status === "live" ? "bg-brand-soft text-brand-ink" : "bg-black/[.05] text-muted"}`}>{p.status === "live" ? "Live" : "Draft"}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${licensed ? "bg-warn-soft text-warn" : "bg-[#eef5ff] text-[#0a6fd6]"}`}>{licensed ? "Licensed" : "Original (reference)"}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={undo} disabled={!history.current.length} className="h-9 rounded-full bg-white px-3.5 text-[13px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.1)] disabled:opacity-40">Undo</button>
          <button onClick={save} disabled={busy || !dirty} className="h-9 rounded-full bg-white px-4 text-[13px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.1)] disabled:opacity-40">{dirty ? "Save draft" : "Saved"}</button>
          {p.status === "live"
            ? <button onClick={() => goLive(false)} disabled={busy} className="h-9 rounded-full bg-ink/90 px-4 text-[13px] font-medium text-white disabled:opacity-50">Unpublish</button>
            : <button onClick={() => goLive(true)} disabled={busy} className="h-9 rounded-full bg-brand px-4 text-[13px] font-semibold text-white disabled:opacity-50">Approve · set live</button>}
        </div>
      </div>
      {msg && <p role="status" className={`rounded-xl px-3 py-2 text-[13px] ${msg.tone === "ok" ? "bg-brand-soft text-brand-ink" : "bg-danger-soft text-danger"}`}>{msg.text}</p>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid grid-cols-2 items-start gap-3 sm:gap-4">
          <section className="glass-card rounded-[22px] p-3 sm:p-4">
            <p className="mb-2 text-[12.5px] font-medium text-muted">Original upload</p>
            {p.hasSource
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={`/api/poster/source/${p.id}`} alt="Uploaded reference" className="w-full rounded-[14px] shadow-[0_0_0_1px_rgba(17,24,20,.07)]" />
              : <div className="grid aspect-square place-items-center rounded-[14px] bg-[#efece6] text-[12.5px] text-muted">No source image</div>}
          </section>
          <section className="glass-card rounded-[22px] p-3 sm:p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
              <p className="text-[12.5px] font-medium text-muted">Knotfy template</p>
              {meta.sizes.length > 1 && (
                <div className="flex gap-1">{meta.sizes.map((s) => <button key={s} onClick={() => setView(s)} className={`rounded-full px-2 py-0.5 text-[11px] ${view === s ? "bg-ink text-white" : "bg-black/[.05] text-muted"}`}>{SIZES[s].label}</button>)}</div>
              )}
            </div>
            <PosterView doc={doc} size={view} scale={0.5} selected={sel} onSelect={setSel} onBox={(id, b) => update(id, b, "box")} />
            <p className="mt-2 text-[11.5px] text-faint">Tap a layer to select. Drag to move, use the blue dot to resize.</p>
          </section>
        </div>

        <aside className="space-y-4">
          {/* Selected layer */}
          <section className="glass-card rounded-[22px] p-4">
            {!L ? <p className="text-[13px] text-muted">Select a layer on the poster or in the list to edit it.</p> : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <input value={L.name} onChange={(e) => update(L.id, { name: e.target.value }, "name")} className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold outline-none" aria-label="Layer name" />
                  {L.type !== "background" && <button onClick={() => remove(L.id)} className="rounded-full bg-danger-soft px-2.5 py-1 text-[12px] font-medium text-danger">Delete</button>}
                </div>
                {L.type !== "background" && (
                  <Field label="Role (what sellers' details fill)">
                    <select value={L.role} onChange={(e) => update(L.id, { role: e.target.value })} className={small}>
                      {ROLES.filter((r) => L.type === "image" ? r === "product_photo" || r === "logo" : L.type === "text" ? r !== "product_photo" && r !== "logo" : r === "decoration").map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                  </Field>
                )}
                {layer?.type === "text" && (<>
                  <Field label="Sample text"><textarea rows={2} value={layer.text} onChange={(e) => update(layer.id, { text: e.target.value }, "text")} className={`${small} h-auto py-2`} /></Field>
                  <div className="grid grid-cols-[1fr_88px] gap-2">
                    <Field label="Font"><select value={layer.font} onChange={(e) => { const f = e.target.value; update(layer.id, isGoogleFont(f) ? { font: f } : { font: f, weight: snapWeight(f as keyof typeof FONTS, layer.weight), italic: false }); }} className={small}>{isGoogleFont(layer.font) && <option value={layer.font}>{fontLabel(layer.font)} (matched)</option>}{FONT_IDS.map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}</select></Field>
                    <Field label="Weight"><select value={layer.weight} onChange={(e) => update(layer.id, { weight: Number(e.target.value) })} className={small}>{(isGoogleFont(layer.font) ? [100, 200, 300, 400, 500, 600, 700, 800, 900] : [...FONTS[layer.font].weights]).map((w) => <option key={w} value={w}>{w}</option>)}</select></Field>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Field label="Size"><input type="number" value={layer.size} onChange={(e) => update(layer.id, { size: Number(e.target.value) }, "size")} className={small} /></Field>
                    <Field label="Max lines"><input type="number" min={1} max={12} value={layer.maxLines} onChange={(e) => update(layer.id, { maxLines: Number(e.target.value) })} className={small} /></Field>
                    <Field label="Line height"><input type="number" step={0.05} value={layer.lineHeight} onChange={(e) => update(layer.id, { lineHeight: Number(e.target.value) }, "lh")} className={small} /></Field>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ALIGNS.map((a) => <button key={a} onClick={() => update(layer.id, { align: a })} className={`rounded-full px-2.5 py-1 text-[12px] ${layer.align === a ? "bg-ink text-white" : "bg-black/[.05]"}`}>{a}</button>)}
                    {(["uppercase", "strike", "autoFit"] as const).map((k) => <button key={k} onClick={() => update(layer.id, { [k]: !layer[k] })} className={`rounded-full px-2.5 py-1 text-[12px] ${layer[k] ? "bg-ink text-white" : "bg-black/[.05]"}`}>{k === "autoFit" ? "auto-fit" : k}</button>)}
                    {!isGoogleFont(layer.font) && FONTS[layer.font].italic.length > 0 && <button onClick={() => update(layer.id, { italic: !layer.italic })} className={`rounded-full px-2.5 py-1 text-[12px] italic ${layer.italic ? "bg-ink text-white" : "bg-black/[.05]"}`}>italic</button>}
                  </div>
                  <ColorField label="Text colour" value={layer.color} palette={doc.palette} onChange={(c) => update(layer.id, { color: c || "#111111" }, "color")} />
                  <ColorField label="Box behind text (button / tag)" value={layer.bg} palette={doc.palette} allowNone onChange={(c) => update(layer.id, { bg: c, pad: c && !layer.pad ? 10 : layer.pad, radius: c && !layer.radius ? 999 : layer.radius }, "bg")} />
                </>)}
                {layer?.type === "shape" && (<>
                  <Field label="Shape"><select value={layer.shape} onChange={(e) => update(layer.id, { shape: e.target.value })} className={small}>{SHAPES.map((s) => <option key={s}>{s}</option>)}</select></Field>
                  <ColorField label="Fill" value={layer.fill} palette={doc.palette} onChange={(c) => update(layer.id, { fill: c || "transparent" }, "fill")} />
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Corner radius"><input type="number" value={layer.radius} onChange={(e) => update(layer.id, { radius: Number(e.target.value) }, "radius")} className={small} /></Field>
                    <Field label="Outline width"><input type="number" value={layer.strokeWidth} onChange={(e) => update(layer.id, { strokeWidth: Number(e.target.value) }, "sw")} className={small} /></Field>
                  </div>
                  {layer.strokeWidth > 0 && <ColorField label="Outline" value={layer.stroke} palette={doc.palette} onChange={(c) => update(layer.id, { stroke: c || "transparent" }, "stroke")} />}
                </>)}
                {layer?.type === "image" && (
                  <div className="grid grid-cols-3 gap-2">
                    <Field label="Frame"><select value={layer.mask} onChange={(e) => update(layer.id, { mask: e.target.value })} className={small}>{MASKS.map((m) => <option key={m}>{m}</option>)}</select></Field>
                    <Field label="Fit"><select value={layer.fit} onChange={(e) => update(layer.id, { fit: e.target.value })} className={small}><option>cover</option><option>contain</option></select></Field>
                    <Field label="Photo #"><input type="number" min={1} max={9} value={layer.index + 1} onChange={(e) => update(layer.id, { index: Math.max(0, Number(e.target.value) - 1) })} className={small} /></Field>
                  </div>
                )}
                {layer?.type === "background" && (
                  <>
                    <Field label="Background"><select value={layer.fill.kind} onChange={(e) => {
                      const k = e.target.value; const c = layer.fill.kind === "solid" ? layer.fill.color : layer.fill.kind === "photo" || layer.fill.kind === "source" ? "#ffffff" : layer.fill.from;
                      update(layer.id, { fill: k === "source" ? { kind: k } : k === "solid" ? { kind: k, color: c } : k === "photo" ? { kind: k, index: 0, overlay: "#000000", overlayOpacity: 0.25 } : { kind: k, from: c, to: "#ffffff", angle: 180 } });
                    }} className={small}><option value="solid">Solid colour</option><option value="linear">Gradient</option><option value="radial">Radial glow</option><option value="photo">Seller photo</option>{doc.source && <option value="source">Original artwork</option>}</select></Field>
                    {layer.fill.kind === "solid" && <ColorField label="Colour" value={layer.fill.color} palette={doc.palette} onChange={(c) => update(layer.id, { fill: { kind: "solid", color: c || "#ffffff" } }, "bgc")} />}
                    {(layer.fill.kind === "linear" || layer.fill.kind === "radial") && (() => { const f = layer.fill; return (<>
                      <ColorField label="From" value={f.from} palette={doc.palette} onChange={(c) => update(layer.id, { fill: { ...f, from: c || "#ffffff" } }, "bgf")} />
                      <ColorField label="To" value={f.to} palette={doc.palette} onChange={(c) => update(layer.id, { fill: { ...f, to: c || "#ffffff" } }, "bgt")} />
                    </>); })()}
                  </>
                )}
                {L.type !== "background" && (
                  <div className="grid grid-cols-3 gap-2">
                    {(["x", "y", "w", "h"] as const).map((k) => <Field key={k} label={`${k.toUpperCase()} %`}><input type="number" step={0.5} value={Math.round(L[k] * 10) / 10} onChange={(e) => update(L.id, { [k]: Number(e.target.value) }, k)} className={small} /></Field>)}
                    <Field label="Rotate °"><input type="number" value={L.rotate} onChange={(e) => update(L.id, { rotate: Number(e.target.value) }, "rot")} className={small} /></Field>
                    <Field label="Opacity"><input type="number" step={0.05} min={0} max={1} value={L.opacity} onChange={(e) => update(L.id, { opacity: Number(e.target.value) }, "op")} className={small} /></Field>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Layers */}
          <section className="glass-card rounded-[22px] p-4">
            <div className="mb-2 flex items-center justify-between"><p className="text-[14px] font-semibold">Layers</p><span className="text-[11.5px] text-muted">top first</span></div>
            <ul className="space-y-1">
              {ordered.map((l) => (
                <li key={l.id} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${sel === l.id ? "bg-[#eef5ff]" : "hover:bg-black/[.03]"}`}>
                  <button onClick={() => setSel(l.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-black/[.05] text-[11px] font-semibold text-ink-2">{TYPE_ICON[l.type]}</span>
                    <span className={`min-w-0 truncate text-[13px] ${l.hidden ? "text-faint line-through" : ""}`}>{l.name}</span>
                    {l.role !== "decoration" && <span className="shrink-0 rounded-full bg-brand-soft px-1.5 py-px text-[10.5px] text-brand-ink">{ROLE_LABEL[l.role]}</span>}
                  </button>
                  {l.type !== "background" && (<>
                    <button onClick={() => move(l.id, 1)} aria-label="Bring forward" className="h-6 w-6 rounded-md text-[12px] text-muted hover:bg-black/[.06]">↑</button>
                    <button onClick={() => move(l.id, -1)} aria-label="Send backward" className="h-6 w-6 rounded-md text-[12px] text-muted hover:bg-black/[.06]">↓</button>
                    <button onClick={() => update(l.id, { hidden: !l.hidden })} aria-label={l.hidden ? "Show" : "Hide"} className="h-6 w-6 rounded-md text-[12px] text-muted hover:bg-black/[.06]">{l.hidden ? "○" : "●"}</button>
                  </>)}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-1.5">{(["text", "shape", "image"] as const).map((t) => <button key={t} onClick={() => addLayer(t)} className="flex-1 rounded-full bg-black/[.05] py-1.5 text-[12.5px] font-medium hover:bg-black/[.08]">+ {t === "image" ? "Photo" : t[0].toUpperCase() + t.slice(1)}</button>)}</div>
          </section>

          {/* Palette + template info */}
          <section className="glass-card space-y-3 rounded-[22px] p-4">
            <p className="text-[14px] font-semibold">Design</p>
            <Field label="Palette (recolours every layer that uses a swatch)">
              <div className="flex flex-wrap gap-2">
                {doc.palette.map((s) => (
                  <label key={s.id} className="flex items-center gap-1.5 rounded-full bg-black/[.04] py-1 pl-1 pr-2.5 text-[12px]">
                    <input type="color" value={s.hex} onChange={(e) => commit({ ...doc, palette: doc.palette.map((x) => (x.id === s.id ? { ...x, hex: e.target.value } : x)) }, `pal:${s.id}`)} className="h-6 w-6 cursor-pointer rounded-full" />{s.name}
                  </label>
                ))}
              </div>
            </Field>
            <Field label="Template name"><input value={meta.name} onChange={(e) => { setMeta({ ...meta, name: e.target.value }); setDirty(true); }} className={inputCls} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Category"><select value={meta.category} onChange={(e) => { setMeta({ ...meta, category: e.target.value }); setDirty(true); }} className={small}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Sizes sellers can use">
                <div className="flex flex-wrap gap-1">{SIZE_KEYS.map((s) => {
                  const on = meta.sizes.includes(s) || s === doc.size;
                  return <button key={s} type="button" disabled={s === doc.size} title={SIZES[s].hint} onClick={() => { setMeta({ ...meta, sizes: on ? meta.sizes.filter((x) => x !== s) : [...meta.sizes, s] }); setDirty(true); }} className={`rounded-full px-2 py-1 text-[11.5px] ${on ? "bg-ink text-white" : "bg-black/[.05] text-muted"}`}>{SIZES[s].label}</button>;
                })}</div>
              </Field>
            </div>
          </section>

          {/* Rights */}
          <section className="glass-card space-y-3 rounded-[22px] p-4">
            <p className="text-[14px] font-semibold">Rights</p>
            <div className="grid grid-cols-2 gap-1.5 rounded-full bg-black/[.05] p-1 text-[12.5px]">
              {(["reference", "licensed"] as const).map((m) => <button key={m} onClick={() => { setMeta({ ...meta, mode: m }); setDirty(true); }} className={`rounded-full py-1.5 ${meta.mode === m ? "bg-white font-medium shadow-sm" : "text-muted"}`}>{m === "reference" ? "Original (reference)" : "Licensed as-is"}</button>)}
            </div>
            <Field label="Source"><input value={meta.sourceUrl} onChange={(e) => { setMeta({ ...meta, sourceUrl: e.target.value }); setDirty(true); }} placeholder="URL or where it came from" className={inputCls} /></Field>
            <Field label="Licence note"><input value={meta.licenceNote} onChange={(e) => { setMeta({ ...meta, licenceNote: e.target.value }); setDirty(true); }} placeholder={licensed ? "e.g. Designed in-house by Knotfy" : "Optional"} className={inputCls} /></Field>
            {licensed ? (
              <label className="flex gap-2.5 rounded-2xl bg-warn-soft p-3 text-[12.5px] text-warn">
                <input type="checkbox" checked={confirm || (p.licenceConfirmed && p.initialMeta.mode === "licensed")} onChange={(e) => setConfirm(e.target.checked)} className="mt-0.5" />
                <span>I confirm Knotfy owns this design or has a licence that allows giving it to sellers to use as-is. This is recorded with the template.</span>
              </label>
            ) : (
              <div className="rounded-2xl bg-[#eef5ff] p-3 text-[12.5px] text-[#0a6fd6]">
                <p className="font-medium">Rebuilt as an original</p>
                {notes ? <ul className="mt-1 list-disc space-y-0.5 pl-4">{notes.split("\n").filter(Boolean).map((n, i) => <li key={i}>{n}</li>)}</ul> : <p className="mt-1">Same layout as the upload, with Knotfy&apos;s own fonts, colours and graphics.</p>}
                <button onClick={rebuild} disabled={busy} className="mt-2 rounded-full bg-white px-3 py-1 font-medium text-[#0a6fd6] shadow-sm disabled:opacity-50">{notes ? "Rebuild again" : "Rebuild as original now"}</button>
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {p.hasSource && <button onClick={redraft} disabled={busy} className="rounded-full bg-black/[.05] px-3 py-1.5 text-[12.5px] font-medium disabled:opacity-50">Redraft from upload (AI)</button>}
              <button onClick={del} disabled={busy} className="rounded-full bg-danger-soft px-3 py-1.5 text-[12.5px] font-medium text-danger disabled:opacity-50">Delete template</button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
