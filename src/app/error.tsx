"use client";
import { useEffect } from "react";
import Link from "next/link";

/** Shown when a page crashes, instead of the framework's default error screen. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    // Report it to Knotfy's log (Admin → Logs): crashes in the browser never reach the server otherwise.
    try {
      const body = JSON.stringify({ message: String(error?.message ?? "").slice(0, 400), code: error?.digest ?? null, path: location.pathname, stack: String(error?.stack ?? "").split("\n").slice(0, 4).join(" | ").slice(0, 600) });
      if (!navigator.sendBeacon?.("/api/logs/client", new Blob([body], { type: "application/json" }))) void fetch("/api/logs/client", { method: "POST", body, keepalive: true });
    } catch { /* never make an error page worse */ }
  }, [error]);
  return (
    <main className="grid min-h-dvh place-items-center bg-[#f6f6f3] px-4 py-10">
      <div className="glass-card w-full max-w-md rounded-[28px] p-8 text-center">
        <p className="text-[13px] font-medium uppercase tracking-[.12em] text-warn">Something went wrong</p>
        <h1 className="mt-3 text-[28px] font-semibold leading-tight tracking-[-0.03em]">That didn&apos;t load properly</h1>
        <p className="mt-3 text-[14.5px] text-muted">Nothing you did is lost. Try again, and if it keeps happening, tell us{error.digest ? ` (code ${error.digest})` : ""}.</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button onClick={reset} className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-[14px] font-semibold text-white">Try again</button>
          <Link href="/dashboard" className="inline-flex h-11 items-center justify-center rounded-full bg-black/[.05] px-5 text-[14px] font-medium">Go to my dashboard</Link>
        </div>
      </div>
    </main>
  );
}
