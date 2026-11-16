"use client";
import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { logSale, type FormState } from "@/app/dashboard/actions";
import { aiReadSale } from "@/app/dashboard/ai-actions";
import { fileToDataUrl } from "./ai/image";
import { Button, Label, inputCls } from "./ui";

export type ChannelOpt = { value: string; label: string };
const REF_RE = /\b([A-Z0-9]{1,6}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4})\b/;
type Read = Awaited<ReturnType<typeof aiReadSale>>;

export function LogSaleButton({ channels, currencySymbol, className = "", label = "Log a sale", variant = "signal", autoOpen = false }: { channels: ChannelOpt[]; currencySymbol: string; className?: string; label?: string; variant?: "signal" | "primary"; autoOpen?: boolean }) {
  const [open, setOpen] = useState(autoOpen);
  return (
    <>
      <Button type="button" variant={variant} className={className} onClick={() => setOpen(true)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        {label}
      </Button>
      {open && createPortal(<LogSaleDialog channels={channels} currencySymbol={currencySymbol} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Spark({ className = "" }: { className?: string }) {
  return <svg className={className} width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>;
}

function LogSaleDialog({ channels, currencySymbol, onClose }: { channels: ChannelOpt[]; currencySymbol: string; onClose: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(logSale, undefined);
  const f = state?.fields;
  const [text, setText] = useState(f?.ref ?? "");
  const [image, setImage] = useState<string | null>(null);
  const [vals, setVals] = useState({ amount: f?.amount ?? "", customerName: f?.customerName ?? "", customerPhone: f?.customerPhone ?? "", note: f?.note ?? "", area: "" });
  const [read, setRead] = useState<Read | null>(null);
  const [reading, startRead] = useTransition();
  const [source, setSource] = useState("manual");
  const ref = useMemo(() => text.toUpperCase().match(REF_RE)?.[1] ?? null, [text]);
  const first = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { first.current?.focus(); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);

  const set = (k: keyof typeof vals) => (e: React.ChangeEvent<HTMLInputElement>) => setVals((v) => ({ ...v, [k]: e.target.value }));
  async function addFile(file?: File | null) { if (file && file.type.startsWith("image/")) setImage(await fileToDataUrl(file)); }

  function runRead() {
    const fd = new FormData();
    fd.set("text", text);
    if (image) fd.set("image", image);
    startRead(async () => {
      const r = await aiReadSale(fd);
      setRead(r);
      if (!r.ok) return;
      const d = r.data;
      setVals((v) => ({
        amount: d.amount ? String(d.amount) : v.amount,
        customerName: d.customerName || v.customerName,
        customerPhone: d.customerPhone || v.customerPhone,
        note: d.items ? `${d.items}${d.area ? `, ${d.area}` : ""}` : v.note,
        area: d.area || v.area,
      }));
      if (d.ref && !REF_RE.test(text.toUpperCase())) setText((t) => `${t.trim()}${t.trim() ? "\n" : ""}(ref ${d.ref})`);
      setSource(d.by === "ai" ? (image ? "ai_image" : "ai_text") : "manual");
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal aria-labelledby="ls-title" onClick={(e) => e.stopPropagation()}
        className="rise max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[30px] bg-white p-5 shadow-[0_0_0_1px_rgba(0,0,0,.05),0_40px_100px_-20px_rgba(0,0,0,.35)] sm:rounded-[28px] sm:p-6">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line sm:hidden" />
        <div className="flex items-start justify-between">
          <div>
            <h2 id="ls-title" className="font-display text-xl font-semibold">Log a sale</h2>
            <p className="mt-1 text-sm text-muted">Paste the chat or bank alert, or drop a screenshot. AI fills in the rest.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="-mr-1 -mt-1 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-sunken">✕</button>
        </div>

        {state?.ok ? (
          <div className="mt-6 rounded-2xl bg-brand-soft p-5 text-center">
            <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-brand text-white shadow-[0_10px_24px_-8px_rgba(10,159,92,.6)]">✓</div>
            <p className="mt-3 font-medium text-brand-ink">{state.ok}</p>
            <div className="mt-5 flex justify-center gap-2">
              <Button variant="secondary" onClick={() => location.reload()}>Log another</Button>
              <Button onClick={onClose}>Done</Button>
            </div>
          </div>
        ) : (
          <form action={action} className="mt-5 space-y-4">
            <input type="hidden" name="source" value={source} />
            <input type="hidden" name="area" value={vals.area} />

            {/* Capture zone */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); addFile(e.dataTransfer.files[0]); }}
              className="relative rounded-[20px] bg-gradient-to-b from-[#f3fbf7] to-white p-1 shadow-[0_0_0_1px_rgba(10,159,92,.16)]">
              <textarea ref={first} name="ref" rows={4} value={text} onChange={(e) => setText(e.target.value)}
                onPaste={(e) => { const file = [...e.clipboardData.files].find((x) => x.type.startsWith("image/")); if (file) { e.preventDefault(); addFile(file); } }}
                placeholder={"Paste the buyer's chat, or a transfer alert:\n“Credit Alert! NGN25,000.00 from TOLU ADEYEMI…”"}
                aria-label="Buyer's message, payment alert or ref code"
                className="block w-full resize-none rounded-[16px] bg-transparent px-3.5 py-3 text-[14px] leading-relaxed text-ink outline-none placeholder:text-faint" />
              {image && (
                <div className="mx-3 mb-2 flex items-center gap-3 rounded-xl bg-white p-2 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt="Screenshot to read" className="h-12 w-12 rounded-lg object-cover" />
                  <span className="flex-1 text-[13px] text-ink-2">Screenshot added</span>
                  <button type="button" onClick={() => setImage(null)} className="px-2 text-[12.5px] text-muted hover:text-ink">Remove</button>
                </div>
              )}
              <div className="flex items-center gap-2 px-2 pb-2">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => addFile(e.target.files?.[0])} />
                <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-ink-2 hover:bg-black/[.04]">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v14H4zM4 16l4.5-4.5L13 16M13 14l2.5-2.5L20 16" /></svg>
                  Screenshot
                </button>
                <span className="flex-1 text-[12px] text-faint">{ref ? <span className="font-medium text-brand">Ref {ref} found</span> : ""}</span>
                <button type="button" onClick={runRead} disabled={reading || (!text.trim() && !image)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] px-4 text-[13px] font-semibold text-white shadow-[0_6px_16px_-6px_rgba(10,159,92,.7),inset_0_1px_0_rgba(255,255,255,.25)] transition active:scale-[.97] disabled:opacity-40">
                  <Spark className={reading ? "animate-spin" : ""} /> {reading ? "Reading…" : "Read it"}
                </button>
              </div>
            </div>

            {read && (read.ok ? (
              <div className="slide-in flex items-start gap-2.5 rounded-2xl bg-[#f6f4ff] px-3.5 py-3 text-[13px] text-ink-2 shadow-[0_0_0_1px_rgba(123,97,255,.14)]">
                <Spark className="mt-0.5 shrink-0 text-violet" />
                <div className="min-w-0">
                  <p className="text-ink">{read.data.summary}</p>
                  <p className="mt-0.5 text-[12px] text-muted">{read.data.by === "ai" ? `Read by AI · ${read.data.confidence} confidence · check before saving` : "Quick read · check before saving"}{read.left !== null ? ` · ${read.left} AI actions left` : ""}</p>
                  {read.note && <p className="mt-1 text-[12px] text-warn">{read.note}</p>}
                </div>
              </div>
            ) : (
              <p role="alert" className="rounded-xl bg-warn-soft px-3 py-2 text-[13px] text-warn">{read.error} {read.upgrade && <Link href="/dashboard/billing" className="font-medium underline">Upgrade</Link>}</p>
            ))}

            {!ref && (
              <div>
                <Label htmlFor="channel" hint="no ref in the message">Where did this buyer come from?</Label>
                <select id="channel" name="channel" className={inputCls} defaultValue="">
                  <option value="">Choose a channel…</option>
                  {channels.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            )}
            <div>
              <Label htmlFor="amount">Amount paid</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">{currencySymbol}</span>
                <input id="amount" name="amount" inputMode="decimal" required value={vals.amount} onChange={set("amount")} placeholder="25,000" className={`${inputCls} pl-9 tabular`} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="cn" hint="optional">Customer</Label><input id="cn" name="customerName" value={vals.customerName} onChange={set("customerName")} placeholder="Tolu A." className={inputCls} /></div>
              <div><Label htmlFor="cp" hint="optional">Phone</Label><input id="cp" name="customerPhone" inputMode="tel" value={vals.customerPhone} onChange={set("customerPhone")} placeholder="0803…" className={inputCls} /></div>
            </div>
            <div>
              <Label htmlFor="note" hint="optional">What they bought</Label>
              <input id="note" name="note" value={vals.note} onChange={set("note")} placeholder="2 bags, delivered to Lekki" className={inputCls} />
            </div>
            {state?.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Saving…" : "Log sale"}</Button>
            <p className="text-center text-[11.5px] text-faint">Adding a name or phone builds your customer book, so you can sell to them again.</p>
          </form>
        )}
      </div>
    </div>
  );
}
