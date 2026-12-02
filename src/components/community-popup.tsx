"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { POPUP, usePopupTurn } from "@/lib/popup-queue";
import { SocialIcon } from "./social-icon";
import type { SocialKey } from "@/lib/socials";

/** "Join the Knotfy community": the WhatsApp channel first, then the socials. Once per browser. */
export function CommunityPopup({ links }: { links: { join: string; isGroup: boolean; socials: { p: SocialKey; url: string }[] } }) {
  const place = links.isGroup ? "group" : "channel";
  const path = usePathname();
  const busy = /^\/dashboard\/(links\/new|start-trial|billing|checkout)/.test(path);
  const [want, setWant] = useState(false);
  const open = usePopupTurn("community", want && !busy, POPUP.community);
  useEffect(() => {
    try { if (localStorage.getItem("kn-community")) return; } catch {}
    const t = setTimeout(() => setWant(true), 1500);
    return () => clearTimeout(t);
  }, []);
  const close = () => { try { localStorage.setItem("kn-community", String(Date.now())); } catch {} setWant(false); };
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center" onClick={close}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-full max-w-[420px] overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.45)]">
        <div className="bg-[radial-gradient(120%_90%_at_20%_0%,#e7fbef_0%,#f4f7ff_55%,#ffffff_100%)] px-6 pb-6 pt-7">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#25d366] text-white shadow-[0_10px_24px_-10px_rgba(37,211,102,.8)]">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" /></svg>
          </span>
          <h2 className="mt-4 text-[23px] font-semibold leading-tight tracking-[-0.02em] text-[#111]">Join the Knotfy {place}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-black/60">Short tips that bring more buyers, new features before anyone else, and how other sellers set up their pages. {links.isGroup ? "You can leave any time." : "Nobody sees your number, and you can leave any time."}</p>
          {links.socials.length > 0 && (
            <div className="mt-5">
              <p className="text-[12.5px] font-medium text-black/45">Follow Knotfy</p>
              <div className="mt-2 flex gap-2">
                {links.socials.map((x) => (
                  <a key={x.p} href={x.url} target="_blank" rel="noopener noreferrer" aria-label={`Knotfy on ${x.p}`} className="rounded-full transition hover:-translate-y-0.5"><SocialIcon p={x.p} size={40} /></a>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="flex gap-2.5 border-t border-black/[.06] px-5 py-4">
          <button type="button" onClick={close} className="h-11 rounded-full px-4 text-[14px] font-medium text-black/55">Not now</button>
          <a href={links.join} target="_blank" rel="noopener noreferrer" onClick={close} className="flex h-11 flex-1 items-center justify-center rounded-full bg-[#25d366] text-[14.5px] font-semibold text-[#06140c]">Join the {place}</a>
        </div>
      </div>
    </div>,
    document.body,
  );
}
