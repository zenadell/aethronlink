"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ingestPoster } from "@/app/admin/posters/actions";
import { fileToDataUrl } from "../ai/image";
import { inputCls } from "../ui";

type Item = { key: string; name: string; thumb: string; state: "queued" | "reading" | "done" | "failed"; id?: string; note?: string };
const dims = (src: string) => new Promise<{ w: number; h: number }>((res) => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => res({ w: 1080, h: 1080 }); i.src = src; });

export function PosterUploader({ aiOn }: { aiOn: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"reference" | "licensed">("reference");
  const [sourceUrl, setSourceUrl] = useState("");
  const [licence, setLicence] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);
  const running = items.some((i) => i.state === "queued" || i.state === "reading");
  const patch = (key: string, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...p } : x)));

  async function add(files: FileList | File[]) {
    const list = [...files].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type)).slice(0, 30);
    if (!list.length) return;
    const prepared = await Promise.all(list.map(async (f) => ({ f, data: await fileToDataUrl(f, 1600, 0.93) })));
    const fresh: Item[] = prepared.map(({ f, data }) => ({ key: `${f.name}-${Math.random().toString(36).slice(2, 7)}`, name: f.name, thumb: data, state: "queued" }));
    setItems((xs) => [...fresh, ...xs]);
    // One at a time: each is a vision call, and drafts appear as they finish.
    for (let n = 0; n < fresh.length; n++) {
      const it = fresh[n];
      patch(it.key, { state: "reading" });
      const { w, h } = await dims(prepared[n].data);
      const fd = new FormData();
      fd.set("image", prepared[n].data); fd.set("w", String(w)); fd.set("h", String(h)); fd.set("fileName", it.name);
      fd.set("mode", mode); fd.set("sourceUrl", sourceUrl); fd.set("licenceNote", licence);
      try {
        const r = await ingestPoster(fd);
        patch(it.key, r.ok ? { state: "done", id: r.id, name: r.name, note: r.ai ? `Draft ready · ${(r.ms / 1000).toFixed(1)}s` : "Blank layout (AI couldn't read it)" } : { state: "failed", note: r.error });
      } catch { patch(it.key, { state: "failed", note: "Upload failed. Try a smaller image." }); }
    }
    router.refresh();
  }

  return (
    <section className="glass-card rounded-[26px] p-5 sm:p-6">
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
          className={`grid min-h-[190px] place-items-center rounded-[20px] border-2 border-dashed p-6 text-center transition ${over ? "border-brand bg-brand-soft/40" : "border-black/[.1] bg-[#fafaf8]"}`}>
          <div>
            <p className="text-[15px] font-medium">Drop reference designs here</p>
            <p className="mt-1 text-[13px] text-muted">JPEG, PNG or WebP · many at once · square, 4:5 or 9:16</p>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
            <button type="button" onClick={() => input.current?.click()} disabled={running} className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-5 text-[14px] font-medium text-white disabled:opacity-50">{running ? "Converting…" : "Choose images"}</button>
            {!aiOn && <p className="mt-3 text-[12.5px] text-warn">AI is off in this environment, so uploads start from a blank layout you rebuild by hand.</p>}
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-[13px] font-medium text-ink-2">How will these be used?</p>
          <label className={`flex cursor-pointer gap-3 rounded-2xl p-3 text-[13px] ${mode === "reference" ? "bg-white shadow-[0_0_0_1.5px_var(--brand)]" : "bg-white/60 shadow-[0_0_0_1px_rgba(0,0,0,.08)]"}`}>
            <input type="radio" name="mode" checked={mode === "reference"} onChange={() => setMode("reference")} className="mt-0.5 accent-[var(--brand)]" />
            <span><b className="font-medium text-ink">Reference (recommended)</b><br /><span className="text-muted">Rebuilt as an original Knotfy design: same layout and feel, our own fonts, colours and graphics.</span></span>
          </label>
          <label className={`flex cursor-pointer gap-3 rounded-2xl p-3 text-[13px] ${mode === "licensed" ? "bg-white shadow-[0_0_0_1.5px_#c76a00]" : "bg-white/60 shadow-[0_0_0_1px_rgba(0,0,0,.08)]"}`}>
            <input type="radio" name="mode" checked={mode === "licensed"} onChange={() => setMode("licensed")} className="mt-0.5" />
            <span><b className="font-medium text-ink">Licensed, use as-is</b><br /><span className="text-muted">Only if you own it or have a licence that allows giving it to sellers. You&apos;ll confirm before it goes live.</span></span>
          </label>
          {mode === "licensed" && (
            <div className="space-y-2">
              <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="Source (URL or where it came from)" className={inputCls} />
              <input value={licence} onChange={(e) => setLicence(e.target.value)} placeholder="Licence (e.g. made by us, bought from…)" className={inputCls} />
            </div>
          )}
        </div>
      </div>

      {items.length > 0 && (
        <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((it) => (
            <li key={it.key} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.thumb} alt="" className="h-12 w-12 shrink-0 rounded-[10px] object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{it.name}</p>
                <p className={`truncate text-[12px] ${it.state === "failed" ? "text-danger" : it.note?.startsWith("Blank") ? "text-warn" : "text-muted"}`}>
                  {it.state === "queued" ? "Waiting…" : it.state === "reading" ? "Reading the layout…" : it.state === "failed" ? it.note : it.note ?? "Draft ready"}
                </p>
              </div>
              {it.state === "reading" && <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-black/10 border-t-brand" />}
              {it.id && <Link href={`/admin/posters/${it.id}`} className="shrink-0 rounded-full bg-black/[.05] px-3 py-1.5 text-[12.5px] font-medium text-ink hover:bg-black/[.08]">Review</Link>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
