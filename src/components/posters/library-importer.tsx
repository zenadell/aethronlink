"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { finishImport, importImage, importPin, readPinterestBoard } from "@/app/admin/posters/library/actions";
import { fileToDataUrl } from "../ai/image";
import { inputCls } from "../ui";

type Job = () => Promise<{ ok: boolean; skipped?: string; error?: string }>;
type Tally = { total: number; done: number; added: number; dupes: number; skipped: number; failed: number; last: string };
const fresh = (total: number): Tally => ({ total, done: 0, added: 0, dupes: 0, skipped: 0, failed: 0, last: "" });
const IMAGE = /\.(jpe?g|png|webp)$/i;

/** Runs jobs 3 at a time and keeps a running count, so hundreds of designs can be dropped in one go. */
async function runAll(jobs: Job[], onTick: (fn: (t: Tally) => Tally) => void, stop: { current: boolean }) {
  let next = 0;
  const worker = async () => {
    while (next < jobs.length && !stop.current) {
      const job = jobs[next++];
      let r: Awaited<ReturnType<Job>>;
      try { r = await job(); } catch { r = { ok: false, error: "Upload failed" }; }
      onTick((t) => ({
        ...t, done: t.done + 1, added: t.added + (r.ok ? 1 : 0), dupes: t.dupes + (r.skipped === "duplicate" ? 1 : 0),
        skipped: t.skipped + (r.skipped && r.skipped !== "duplicate" ? 1 : 0), failed: t.failed + (!r.ok && !r.skipped ? 1 : 0), last: r.ok ? t.last : r.error ?? t.last,
      }));
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

export function LibraryImporter() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const stop = useRef(false);
  const [over, setOver] = useState(false);
  const [tally, setTally] = useState<Tally | null>(null);
  const [running, setRunning] = useState(false);
  const [board, setBoard] = useState("");
  const [note, setNote] = useState<string | null>(null);

  const go = async (jobs: Job[], how: string) => {
    if (!jobs.length) return;
    stop.current = false; setRunning(true); setTally(fresh(jobs.length));
    let added = 0;
    await runAll(jobs, (fn) => setTally((t) => { const n = fn(t ?? fresh(jobs.length)); added = n.added; return n; }), stop);
    await finishImport(added, how).catch(() => null);
    setRunning(false); router.refresh();
  };

  async function addFiles(list: FileList | File[]) {
    setNote(null);
    const files: File[] = [];
    for (const f of [...list]) {
      if (/\.zip$/i.test(f.name) || f.type.includes("zip")) {
        // ZIPs are unpacked here in the browser; only the pictures inside are uploaded.
        const { unzipSync } = await import("fflate");
        try {
          const entries = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (e) => IMAGE.test(e.name) && !e.name.includes("__MACOSX") });
          for (const [name, data] of Object.entries(entries)) {
            const type = /\.png$/i.test(name) ? "image/png" : /\.webp$/i.test(name) ? "image/webp" : "image/jpeg";
            files.push(new File([new Uint8Array(data)], name.split("/").pop() ?? name, { type }));
          }
        } catch { setNote(`Couldn't open ${f.name}. Is it a normal .zip file?`); }
      } else if (/^image\/(jpeg|png|webp)$/.test(f.type) || IMAGE.test(f.name)) files.push(f);
    }
    if (!files.length) { setNote((n) => n ?? "No JPEG, PNG or WebP pictures found."); return; }
    await go(files.map((f) => async () => {
      const fd = new FormData();
      fd.set("image", await fileToDataUrl(f, 1600, 0.9)); fd.set("fileName", f.name);
      return importImage(fd);
    }), files.length > 1 ? "upload" : "single upload");
  }

  async function addBoard() {
    setNote(null);
    const r = await readPinterestBoard(board);
    if (!r.ok) { setNote(r.error); return; }
    if (!r.pins.length) { setNote(r.already ? `All ${r.already} pins from “${r.board}” are already in the library.` : `No pictures found on “${r.board}”.`); return; }
    setNote(`Importing ${r.pins.length} pins from “${r.board}”${r.already ? ` (${r.already} already in the library)` : ""}.`);
    setBoard("");
    await go(r.pins.map((p) => () => importPin(p)), `pinterest: ${r.board}`);
  }

  const pct = tally ? Math.round((tally.done / Math.max(1, tally.total)) * 100) : 0;
  return (
    <section className="glass-card rounded-[26px] p-5 sm:p-6">
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (!running) addFiles(e.dataTransfer.files); }}
          className={`grid min-h-[200px] place-items-center rounded-[20px] border-2 border-dashed p-6 text-center transition ${over ? "border-brand bg-brand-soft/40" : "border-black/[.1] bg-[#fafaf8]"}`}>
          <div>
            <p className="text-[15px] font-medium">Drop posters or a ZIP file here</p>
            <p className="mt-1 text-[13px] text-muted">Hundreds at once · JPEG, PNG, WebP or .zip · duplicates are skipped</p>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,.zip,application/zip" multiple className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
            <button type="button" onClick={() => input.current?.click()} disabled={running} className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-5 text-[14px] font-medium text-white disabled:opacity-50">Choose files</button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-[14px] font-semibold">Import a Pinterest board</p>
          <p className="text-[12.5px] leading-relaxed text-muted">Paste the link of a <b className="font-medium text-ink-2">public</b> board. Knotfy takes its newest 50 pins; for more, split them into several boards (or board sections) and paste each one.</p>
          <form onSubmit={(e) => { e.preventDefault(); if (board.trim() && !running) addBoard(); }} className="flex gap-2">
            <input value={board} onChange={(e) => setBoard(e.target.value)} placeholder="pinterest.com/yourname/flyers" aria-label="Pinterest board link" className={`${inputCls} min-w-0 flex-1`} />
            <button disabled={running || !board.trim()} className="h-12 shrink-0 rounded-full bg-brand px-4 text-[14px] font-semibold text-white disabled:opacity-50">Import</button>
          </form>
        </div>
      </div>

      {note && <p className="mt-4 rounded-2xl bg-[#f6f6f3] px-4 py-3 text-[13px] text-ink-2">{note}</p>}
      {tally && (
        <div className="mt-4 rounded-2xl bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[14px] font-semibold">{running ? `Importing ${tally.done} of ${tally.total}…` : `Done: ${tally.added} added`}</p>
            {running && <button onClick={() => { stop.current = true; }} className="text-[13px] font-medium text-muted underline">Stop</button>}
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} /></div>
          <p className="mt-2.5 text-[12.5px] text-muted">{tally.added} added · {tally.dupes} duplicates skipped · {tally.skipped} not posters or too small{tally.failed ? ` · ${tally.failed} failed` : ""}{tally.failed && tally.last ? ` (${tally.last})` : ""}</p>
        </div>
      )}
    </section>
  );
}
