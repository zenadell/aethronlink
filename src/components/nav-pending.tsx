"use client";
import { useLinkStatus } from "next/link";

/**
 * Instant 0ms feedback when a dynamic <Link> is tapped (must be rendered inside the <Link>).
 * Shows the top green progress bar (and an optional inline spinner) before the server replies,
 * so the app never feels frozen on a click.
 */
export function LinkPending({ dot = false }: { dot?: boolean }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <>
      <span aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-[#00c46a]/15">
        <span className="nav-progress block h-full w-1/3 rounded-full bg-[#00c46a]" />
      </span>
      {dot && <span aria-hidden className="ml-auto h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-[1.75px] border-current/25 border-t-current" />}
    </>
  );
}
