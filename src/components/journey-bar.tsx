"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Journey } from "@/lib/journey";

/**
 * Shown on every dashboard page while a seller is finishing their page for Google or Featured: how many
 * steps are left and one button to the next. After each save on Profile the spotlight moves to the next
 * missing field by itself, so they're walked through without hunting.
 */
export function JourneyBar({ j }: { j: Journey }) {
  const path = usePathname();
  const router = useRouter();
  const last = useRef(j.next.key);
  useEffect(() => {
    if (last.current === j.next.key) return;
    last.current = j.next.key;
    if (path === "/dashboard/profile") router.replace(j.next.href, { scroll: false });
  }, [j.next.key, j.next.href, path, router]);
  const done = j.total - j.left;
  return (
    <div className="mb-5 overflow-hidden rounded-[20px] bg-[#0b1a12] text-white shadow-[0_14px_40px_-18px_rgba(0,0,0,.55)]">
      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-[18px]">{j.kind === "google" ? "🔎" : "⭐"}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold text-[#5ee39a]">{j.goal} · {j.left} {j.left === 1 ? "step" : "steps"} left</p>
          <p className="text-[15px] font-semibold leading-snug">Next: {j.next.label}</p>
        </div>
        <Link href={j.next.href} scroll={false} className="flex h-10 shrink-0 items-center rounded-full bg-white px-4 text-[14px] font-semibold text-[#0b1a12]">Show me</Link>
      </div>
      <div className="h-1 bg-white/10"><div className="h-full bg-[#5ee39a] transition-all duration-700" style={{ width: `${Math.round((done / j.total) * 100)}%` }} /></div>
    </div>
  );
}
