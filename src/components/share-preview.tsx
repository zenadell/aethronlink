"use client";
import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { resetLinkPreview } from "@/app/dashboard/actions";

/**
 * "When you share your link": the exact card WhatsApp, Instagram and X show, and where it comes
 * from. A custom preview (set in Links) replaces the one made from the profile, so say so plainly.
 */
export function SharePreview({ linkId, img, title, text, host, custom }: { linkId: string; img: string; title: string; text: string; host: string; custom: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <section>
      <h2 className="mb-2 px-1 text-[13px] font-medium text-muted">When you share your link</h2>
      <div className="rounded-[20px] bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)]">
        <div className="overflow-hidden rounded-2xl bg-[#e7f3ea] p-2">
          <div className="overflow-hidden rounded-xl bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img} alt="Link preview" className="aspect-[1200/630] w-full object-cover" />
            <div className="px-3 py-2"><p className="truncate text-[13.5px] font-semibold text-ink">{title}</p><p className="line-clamp-2 text-[12.5px] text-muted">{text}</p><p className="mt-0.5 text-[11.5px] text-faint">{host}</p></div>
          </div>
        </div>
        <p className="mt-3 text-[13px] text-ink-2">
          {custom ? <>This is a <b className="font-medium">custom preview</b> you set in Links, so it doesn&apos;t follow your profile.</> : "Made automatically from your cover photo, logo and bio, so it updates when you change your profile."}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {custom && <button type="button" disabled={busy} onClick={() => start(async () => { await resetLinkPreview(linkId); router.refresh(); })} className="h-10 rounded-full bg-ink px-4 text-[13.5px] font-semibold text-white disabled:opacity-50">{busy ? "Switching…" : "Use my profile instead"}</button>}
          <Link href={`/dashboard/links/${linkId}#preview`} className="inline-flex h-10 items-center rounded-full bg-black/[.05] px-4 text-[13.5px] font-medium">{custom ? "Edit custom preview" : "Set a custom preview"}</Link>
        </div>
        <p className="mt-2 text-[11.5px] text-muted">WhatsApp remembers a link&apos;s preview for a while, so chats where you already sent it may keep the old one. New shares show the new one.</p>
      </div>
    </section>
  );
}
