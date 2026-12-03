"use client";
import { POPUP, usePopupTurn } from "@/lib/popup-queue";
import { useEffect, useState } from "react";
import { markNoticeRead } from "@/app/dashboard/notices/actions";
import { TIER_INFO, type Tier } from "@/lib/plans";
import { StatusSheet } from "./status-sheet";
import { confetti } from "@/lib/confetti";

/** The plan a gift notice is about ("You can try Business now"), so the sheet can list what's included. */
function giftTier(n: { title: string; ctaHref: string }): Tier | null {
  const q = n.ctaHref.match(/included=(pro|business)/)?.[1];
  if (q) return q as Tier;
  const t = n.title.match(/^You can try (Pro|Business)\b/)?.[1];
  return t ? (t.toLowerCase() as Tier) : null;
}

/** Shows one unread notice from the Knotfy team (e.g. a plan upgrade) as a celebration sheet, once. */
// Notices closed in this browser. Remembered right away, so a page change that happens before the server
// has saved "seen" can never bring the same pop-up back.
const SEEN = "kn-notice-seen";
const seenIds = (): string[] => { try { return JSON.parse(sessionStorage.getItem(SEEN) || "[]"); } catch { return []; } };
const remember = (id: string) => { try { sessionStorage.setItem(SEEN, JSON.stringify([...seenIds(), id].slice(-50))); } catch {} };

export function NoticeSheet({ notice }: { notice: { id: string; title: string; body: string; ctaLabel: string; ctaHref: string; image?: string } | null }) {
  const [want, setOpen] = useState(false);
  const open = usePopupTurn(`notice:${notice?.id ?? ""}`, want, POPUP.notice); // waits its turn behind other pop-ups
  const [showIncluded, setShowIncluded] = useState(false);
  useEffect(() => {
    if (!notice || seenIds().includes(notice.id)) return;
    const t = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, [notice]);
  // A finished page ("Well done! …"): celebrate the moment the sheet opens.
  const win = !!notice?.title.startsWith("Well done!");
  useEffect(() => { if (open && win) confetti(); }, [open, win]);
  if (!notice) return null;
  const close = () => { remember(notice.id); setOpen(false); void markNoticeRead(notice.id); };
  const tier = giftTier(notice);

  if (tier) {
    const info = TIER_INFO[tier];
    const body = showIncluded ? (
      <span className="block text-left">
        <span className="mb-2 block text-center">Everything in {info.name}, free until your gift ends:</span>
        <span className="block space-y-1.5">
          {info.highlights.map((h) => (
            <span key={h} className="flex items-start gap-2 text-[13.5px]"><span className="mt-[1px] text-[#00a456]">✓</span><span>{h}</span></span>
          ))}
        </span>
      </span>
    ) : notice.body;
    return (
      <StatusSheet open={open} state="success" onClose={close} title={notice.title} body={body}
        actions={showIncluded
          ? [{ label: "Start exploring", primary: true }]
          : [{ label: "Close" }, { label: notice.ctaLabel || "See what's included", primary: true, onClick: () => setShowIncluded(true) }]} />
    );
  }
  if (win) return (
    <StatusSheet open={open} state="success" onClose={close} title={notice.title} body={notice.body}
      actions={[...(notice.ctaHref ? [{ label: notice.ctaLabel || "View my page", href: notice.ctaHref, primary: true }] : []), { label: "Go to my dashboard", href: "/dashboard", primary: !notice.ctaHref }, { label: "Close" }]} />
  );
  // An announcement with a picture (e.g. a before/after of a redesign): the picture replaces the badge.
  // eslint-disable-next-line @next/next/no-img-element
  const pic = notice.image ? <img src={notice.image} alt="" className="w-full rounded-[18px] shadow-[0_0_0_1px_rgba(0,0,0,.06)]" /> : undefined;
  return (
    <StatusSheet open={open} state="success" icon={pic} onClose={close} title={notice.title} body={notice.body}
      actions={notice.ctaHref ? [{ label: "Close" }, { label: notice.ctaLabel || "Open", href: notice.ctaHref, primary: true }] : [{ label: "Close", primary: true }]} />
  );
}
