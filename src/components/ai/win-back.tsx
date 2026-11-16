"use client";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { aiWinBack } from "@/app/dashboard/ai-actions";
import { CopyButton } from "../copy";

type R = Awaited<ReturnType<typeof aiWinBack>>;

export function WinBackButton({ id, name, primary = false }: { id: string; name: string; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const [r, setR] = useState<R | null>(null);
  const [text, setText] = useState("");
  const [busy, start] = useTransition();
  const go = () => {
    setOpen(true);
    const fd = new FormData(); fd.set("id", id);
    start(async () => { const out = await aiWinBack(fd); setR(out); if (out.ok) setText(out.data.message); });
  };
  const phone = r?.ok ? r.data.phone : null;
  return (
    <>
      <button type="button" onClick={go}
        className={primary
          ? "inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] px-3.5 text-[13px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(10,159,92,.8)]"
          : "inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.16)]"}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z" /></svg>
        Win back
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal onClick={(e) => e.stopPropagation()} className="rise w-full max-w-md rounded-t-[30px] bg-white p-5 shadow-[0_40px_100px_-20px_rgba(0,0,0,.35)] sm:rounded-[28px] sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold">Message {name.split(" ")[0]}</h2>
                <p className="mt-1 text-sm text-muted">A personal note, written from their history. Edit anything before you send.</p>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="-mr-1 -mt-1 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-sunken">✕</button>
            </div>
            {busy || !r ? (
              <div className="mt-5 space-y-2 rounded-2xl bg-[#f6f4ff] p-4">
                {[90, 75, 55].map((w) => <div key={w} className="h-3 animate-pulse rounded-full bg-violet/15" style={{ width: `${w}%` }} />)}
                <p className="pt-1 text-[12px] text-muted">Writing…</p>
              </div>
            ) : r.ok ? (
              <>
                {/* WhatsApp-style bubble, editable */}
                <div className="mt-5 rounded-[22px] bg-[#e9f7ef] p-3">
                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} aria-label="Message"
                    className="block w-full resize-none rounded-[16px] rounded-br-[6px] bg-[#d9fdd3] px-3.5 py-3 text-[14.5px] leading-relaxed text-ink shadow-[0_1px_1px_rgba(0,0,0,.08)] outline-none" />
                </div>
                {r.note && <p className="mt-2 text-[12px] text-warn">{r.note}</p>}
                <div className="mt-4 flex items-center gap-2">
                  {phone ? (
                    <a href={`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
                      className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand text-[14.5px] font-semibold text-white shadow-[0_8px_24px_-8px_rgba(10,159,92,.6)]">Open in WhatsApp</a>
                  ) : <p className="flex-1 text-[12.5px] text-muted">No phone saved for this customer. Copy and send it yourself.</p>}
                  <CopyButton text={text} className="!h-11 !px-4" />
                </div>
              </>
            ) : (
              <p className="mt-5 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">{r.error} {r.upgrade && <Link href="/dashboard/billing" className="font-medium underline">Upgrade</Link>}</p>
            )}
          </div>
        </div>, document.body)}
    </>
  );
}
