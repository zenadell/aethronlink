"use client";
import { useEffect, useState } from "react";
import { markNoticeRead } from "@/app/dashboard/notices/actions";
import { StatusSheet } from "./status-sheet";

/** Shows one unread notice from the Knotfy team (e.g. a plan upgrade) as a celebration sheet, once. */
export function NoticeSheet({ notice }: { notice: { id: string; title: string; body: string; ctaLabel: string; ctaHref: string } | null }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (notice) { const t = setTimeout(() => setOpen(true), 600); return () => clearTimeout(t); } }, [notice]);
  if (!notice) return null;
  const close = () => { setOpen(false); void markNoticeRead(notice.id); };
  return (
    <StatusSheet open={open} state="success" onClose={close} title={notice.title} body={notice.body}
      actions={notice.ctaHref ? [{ label: "Close" }, { label: notice.ctaLabel || "Open", href: notice.ctaHref, primary: true }] : [{ label: "Close", primary: true }]} />
  );
}
