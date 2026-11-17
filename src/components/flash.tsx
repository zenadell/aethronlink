"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const MSG: Record<string, [string, "ok" | "warn"]> = {
  "verified=1": ["Email confirmed. You're all set.", "ok"],
  "verified=expired": ["That confirmation link expired. Send a new one from Settings.", "warn"],
  "reset=1": ["Password changed. You're signed in.", "ok"],
};

/** One-time toast for results that arrive via a redirect (email links, password reset). */
export function Flash() {
  const sp = useSearchParams(), router = useRouter(), path = usePathname();
  const hit = Object.keys(MSG).find((k) => { const [a, b] = k.split("="); return sp.get(a) === b; });
  const [msg, setMsg] = useState<[string, "ok" | "warn"] | null>(null);
  useEffect(() => {
    if (!hit) return;
    setMsg(MSG[hit]);
    router.replace(path, { scroll: false });
    const t = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(t);
  }, [hit, path, router]);
  if (!msg) return null;
  return (
    <div role="status" className={`slide-in fixed left-1/2 top-5 z-[60] -translate-x-1/2 rounded-full px-4 py-2.5 text-[14px] font-medium shadow-[0_10px_30px_-10px_rgba(0,0,0,.35)] ${msg[1] === "ok" ? "bg-ink text-white" : "bg-warn-soft text-warn"}`}>{msg[0]}</div>
  );
}
