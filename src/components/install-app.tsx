"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { POPUP, usePopupTurn } from "@/lib/popup-queue";
import { markInstalled } from "@/app/dashboard/app-actions";

/**
 * "Put Knotfy on your home screen". Many sellers lose the dashboard among browser tabs; an icon on the
 * phone opens it straight away, full screen, like an app (no app store). Each phone gets its own steps:
 * Android Chrome installs in one tap; iPhone uses Share → Add to Home Screen; the Instagram/TikTok/
 * Facebook browsers can't install, so those sellers are shown how to open Knotfy in their real browser.
 */
type Kind = "android-prompt" | "android" | "ios-safari" | "ios-other" | "in-app" | "desktop";
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: BIP | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as BIP; listeners.forEach((f) => f()); });
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

function detect(): Kind {
  const ua = navigator.userAgent;
  if (/Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|BytedanceWebview|Snapchat|Twitter|Line\//i.test(ua)) return "in-app";
  if (/Android/i.test(ua)) return deferred ? "android-prompt" : "android";
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS|FxiOS|EdgiOS/i.test(ua) ? "ios-other" : "ios-safari";
  return deferred ? "android-prompt" : "desktop";
}

export function useInstallKind() {
  const [kind, setKind] = useState<Kind | null>(null);
  useEffect(() => {
    const update = () => setKind(detect());
    update(); listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);
  return kind;
}

const Share = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="inline -mt-1" aria-label="Share"><path d="M12 15V3M8 7l4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" /></svg>;
const Dots = () => <span className="inline-block rounded-md bg-black/[.06] px-1.5 font-bold leading-tight">⋮</span>;
const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="flex gap-3 text-left text-[14.5px] leading-snug text-ink"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0b1a12] text-[13px] font-semibold text-white">{n}</span><span className="pt-0.5">{children}</span></li>
);

/** The steps for this phone (used by the pop-up and the "Get the Knotfy app" page). */
export function InstallSteps({ kind, onInstalled }: { kind: Kind; onInstalled?: () => void }) {
  const [busy, setBusy] = useState(false);
  if (kind === "android-prompt") return (
    <button type="button" disabled={busy} onClick={async () => {
      if (!deferred) return; setBusy(true);
      await deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null; setBusy(false);
      if (r?.outcome === "accepted") { try { localStorage.setItem("kn-installed", "1"); } catch {} void markInstalled("android").catch(() => null); onInstalled?.(); }
    }} className="h-12 w-full rounded-full bg-[#0b1a12] text-[15.5px] font-semibold text-white disabled:opacity-60">{busy ? "Adding…" : "Add Knotfy to my home screen"}</button>
  );
  if (kind === "in-app") return (
    <ol className="space-y-3">
      <Step n={1}>You&apos;re inside Instagram, TikTok or Facebook. Tap <Dots /> or <b>•••</b> at the top of the screen.</Step>
      <Step n={2}>Tap <b>Open in browser</b> (or <b>Open in Chrome / Safari</b>).</Step>
      <Step n={3}>Knotfy opens in your browser. Come back to this page and follow the steps there.</Step>
    </ol>
  );
  if (kind === "ios-safari") return (
    <ol className="space-y-3">
      <Step n={1}>Tap the <b>Share</b> button <Share /> at the bottom of Safari.</Step>
      <Step n={2}>Scroll down and tap <b>Add to Home Screen</b>.</Step>
      <Step n={3}>Tap <b>Add</b> at the top. The Knotfy icon is now on your phone.</Step>
    </ol>
  );
  if (kind === "ios-other") return (
    <ol className="space-y-3">
      <Step n={1}>Tap the <b>Share</b> button <Share /> next to the address at the top.</Step>
      <Step n={2}>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</Step>
      <Step n={3}>Don&apos;t see it? Open knotfy.com in <b>Safari</b> and do the same there.</Step>
    </ol>
  );
  if (kind === "android") return (
    <ol className="space-y-3">
      <Step n={1}>Tap <Dots /> at the top right of Chrome.</Step>
      <Step n={2}>Tap <b>Add to Home screen</b> (or <b>Install app</b>).</Step>
      <Step n={3}>Tap <b>Add</b> or <b>Install</b>. The Knotfy icon is now on your phone.</Step>
    </ol>
  );
  return <p className="text-[14px] text-muted">On a computer, just bookmark this page. To put Knotfy on your phone, open knotfy.com/dashboard on your phone and you&apos;ll see the steps there.</p>;
}

/** The pop-up (dashboard): from the 2nd visit, never when already installed, at most 3 times, 5 days apart. */
export function InstallApp() {
  const kind = useInstallKind();
  const sp = useSearchParams();
  const path = usePathname();
  const [want, setWant] = useState(false);
  const open = usePopupTurn("install", want, POPUP.install);
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => null);
    // Opened from the home-screen icon: they're set; remember it.
    if (isStandalone() || sp.get("src") === "homescreen") {
      try { localStorage.setItem("kn-installed", "1"); } catch {}
      void markInstalled(sp.get("src") === "homescreen" ? "icon" : "standalone").catch(() => null);
    }
  }, [sp]);
  useEffect(() => {
    if (!kind || kind === "desktop" || isStandalone()) return;
    try {
      if (localStorage.getItem("kn-installed")) return;
      const day = new Date().toDateString();
      const days: string[] = JSON.parse(localStorage.getItem("kn-visit-days") || "[]");
      if (!days.includes(day)) localStorage.setItem("kn-visit-days", JSON.stringify([...days, day].slice(-10)));
      const asked: number[] = JSON.parse(localStorage.getItem("kn-install-asked") || "[]");
      if ((days.length + (days.includes(day) ? 0 : 1)) < 2 || asked.length >= 3 || (asked.length && Date.now() - asked[asked.length - 1] < 5 * 864e5)) return;
    } catch { return; }
    const t = setTimeout(() => setWant(true), 2500);
    return () => clearTimeout(t);
  }, [kind]);
  const shut = () => { try { const a = JSON.parse(localStorage.getItem("kn-install-asked") || "[]"); localStorage.setItem("kn-install-asked", JSON.stringify([...a, Date.now()])); } catch {} setWant(false); };
  if (!open || !kind || path === "/dashboard/app") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center" onClick={shut}>
      <div role="dialog" aria-modal="true" aria-label="Put Knotfy on your home screen" onClick={(e) => e.stopPropagation()} className="w-full max-w-[420px] overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.45)]">
        <div className="bg-[radial-gradient(120%_90%_at_20%_0%,#e7fbef_0%,#f4f7ff_55%,#ffffff_100%)] px-5 pb-4 pt-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app-icon-192-maskable.png" alt="" className="mx-auto h-16 w-16 rounded-[18px] shadow-[0_10px_24px_-10px_rgba(0,0,0,.4)]" />
          <h2 className="mt-3 text-[21px] font-semibold leading-tight tracking-[-0.02em] text-[#111]">Put Knotfy on your home screen</h2>
          <p className="mx-auto mt-1.5 max-w-[320px] text-[14.5px] leading-snug text-black/60">One tap opens your dashboard, like an app. No searching, no lost tabs, no app store.</p>
        </div>
        <div className="px-5 pb-2 pt-4"><InstallSteps kind={kind} onInstalled={shut} /></div>
        <div className="flex gap-2.5 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <button type="button" onClick={shut} className="h-11 flex-1 rounded-full bg-black/[.05] text-[14px] font-medium text-black/70">{kind === "android-prompt" ? "Later" : "Done"}</button>
          <Link href="/dashboard/app" onClick={shut} className="flex h-11 flex-1 items-center justify-center rounded-full bg-black/[.05] text-[14px] font-medium text-black/70">More help</Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
