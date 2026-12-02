"use client";
import { POPUP, usePopupTurn } from "@/lib/popup-queue";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

/**
 * Upgrade suggestions built around Google, shown on the Overview at most once every 5 days:
 * - not on Google yet (Starter or free trial) → Pro: "Put {business} on Google", with their own name as a result;
 * - Pro → Business: "Get your products found on Google", with their own product photos and prices as Shopping cards.
 */
export type NudgeData = {
  kind: "pro" | "business";
  trial: boolean;
  business: string;
  slug: string;
  line: string; // "Fashion & bags in Lekki, Lagos"
  blurb: string;
  price: string; // "₦5,500"
  products: { id: string; name: string; price: string }[];
};

const SNOOZE_DAYS = 5;
const key = (k: string) => `kn-upsell:${k}`;

export function UpgradeNudge({ data }: { data: NudgeData }) {
  const [want, setOpen] = useState(false);
  const open = usePopupTurn("upgrade", want, POPUP.upgrade); // waits its turn behind other pop-ups
  useEffect(() => {
    try {
      const last = Number(localStorage.getItem(key(data.kind)) || 0);
      if (Date.now() - last < SNOOZE_DAYS * 864e5) return;
    } catch { /* storage blocked: show once per visit */ }
    const t = setTimeout(() => setOpen(true), 3500);
    return () => clearTimeout(t);
  }, [data.kind]);
  const close = () => { try { localStorage.setItem(key(data.kind), String(Date.now())); } catch {} setOpen(false); };
  if (!open) return null;

  const pro = data.kind === "pro";
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center" onClick={close}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-full max-w-[440px] overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.45)]">
        <div className="bg-[radial-gradient(120%_90%_at_20%_0%,#e7fbef_0%,#f4f7ff_55%,#ffffff_100%)] px-5 pb-5 pt-6">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0a9f5c]">{pro ? "Pro · Google" : "Business · Google Shopping"}</p>
          <h2 className="mt-1.5 text-[23px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#111]">
            {pro ? <>Put <span className="text-[#0a9f5c]">{data.business}</span> on Google</> : <>Get your products found on Google</>}
          </h2>
          <p className="mt-1.5 text-[14px] leading-snug text-black/60">
            {pro
              ? "When buyers search your business name, your Knotfy page shows up, with your products, socials and WhatsApp button."
              : "Each product gets its own Google page and can show in Google Shopping, so new buyers find you by what you sell, not only your name."}
          </p>

          {/* The example, made from their own business */}
          <div className="mt-4 rounded-[18px] bg-white p-3.5 shadow-[0_0_0_1px_rgba(0,0,0,.06),0_10px_30px_-18px_rgba(0,0,0,.3)]">
            <div className="flex items-center gap-2 rounded-full bg-black/[.045] px-3 py-2 text-[13px] text-black/70">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <span className="truncate">{pro ? `${data.business}${data.line.includes(" in ") ? ` ${data.line.split(" in ").pop()?.split(",")[0]}` : ""}` : data.products[0]?.name || "what you sell"}</span>
            </div>
            {pro ? (
              <div className="mt-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-[#0a9f5c] text-[11px] font-bold text-white">K</span>
                  <span className="min-w-0 leading-tight">
                    <span className="block text-[12.5px] text-black/80">knotfy.com</span>
                    <span className="block truncate text-[11.5px] text-black/45">https://knotfy.com › p › {data.slug}</span>
                  </span>
                </div>
                <p className="mt-1.5 truncate text-[16px] font-medium text-[#1a0dab]">{data.business} · {data.line} – Knotfy</p>
                <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-black/60">{data.blurb}</p>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {data.products.slice(0, 3).map((p) => (
                  <div key={p.id} className="min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photo/${p.id}`} alt="" className="aspect-square w-full rounded-[12px] object-cover" />
                    <p className="mt-1 truncate text-[11.5px] font-medium text-black/80">{p.name || "Your product"}</p>
                    <p className="truncate text-[11.5px] font-semibold text-black">{p.price || "Your price"}</p>
                    <p className="truncate text-[10.5px] text-black/45">{data.business}</p>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-2.5 text-[10.5px] uppercase tracking-[0.06em] text-black/35">Example, made with your page</p>
          </div>

          <ul className="mt-4 space-y-1.5 text-[13.5px] text-black/75">
            {(pro
              ? ["Show up when people search your name", "Listed on Knotfy Explore by category and city", "Up to 3 socials, page design and your weekly report"]
              : ["Your products on Google and Google Shopping", "Top spot on Knotfy Explore", "Up to 25 links, every social, no Knotfy branding"]
            ).map((t) => (
              <li key={t} className="flex gap-2"><span className="text-[#0a9f5c]">✓</span>{t}</li>
            ))}
          </ul>
          {pro && data.trial && <p className="mt-3 rounded-[12px] bg-[#fff7e6] px-3 py-2 text-[12.5px] leading-snug text-[#8a5a00]">Your free trial has the Pro tools, but Google listing starts once you subscribe.</p>}
          {!pro && data.products.every((p) => !p.name) && <p className="mt-3 rounded-[12px] bg-black/[.04] px-3 py-2 text-[12.5px] leading-snug text-black/60">Tip: in Profile, tap a photo to add its name and price.</p>}
        </div>
        <div className="flex items-center gap-2.5 border-t border-black/[.06] px-5 py-4">
          <button type="button" onClick={close} className="h-11 rounded-full px-4 text-[14px] font-medium text-black/55 hover:text-black">Not now</button>
          <Link href={`/dashboard/checkout?tier=${data.kind}&interval=monthly`} onClick={close} className="flex h-11 flex-1 items-center justify-center rounded-full bg-[#111] text-[14.5px] font-semibold text-white">
            {pro ? "Get Pro" : "Get Business"} · {data.price}/month
          </Link>
        </div>
        <p className="px-5 pb-4 text-center text-[11px] text-black/40">Google usually shows new pages within 1–2 weeks. Results can vary.</p>
      </div>
    </div>,
    document.body,
  );
}
