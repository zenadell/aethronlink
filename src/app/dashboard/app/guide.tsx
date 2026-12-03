"use client";
import { InstallSteps, isStandalone, useInstallKind } from "@/components/install-app";
import { useEffect, useState } from "react";

const NAMES = { "android-prompt": "Android", android: "Android", "ios-safari": "iPhone", "ios-other": "iPhone", "in-app": "Instagram / TikTok / Facebook browser", desktop: "computer" } as const;

export function AppGuide() {
  const kind = useInstallKind();
  const [installed, setInstalled] = useState(false);
  useEffect(() => { setInstalled(isStandalone()); }, []);
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/app-icon-192-maskable.png" alt="" className="mx-auto h-20 w-20 rounded-[22px] shadow-[0_14px_30px_-12px_rgba(0,0,0,.4)]" />
        <h1 className="mt-4 text-[28px] font-semibold tracking-[-0.03em]">Get the Knotfy app</h1>
        <p className="mx-auto mt-1.5 max-w-sm text-[15px] leading-relaxed text-muted">Put Knotfy on your phone&apos;s home screen. One tap opens your dashboard, full screen, like any other app. It&apos;s free and takes 10 seconds.</p>
      </div>
      <section className="rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:p-6">
        {installed ? (
          <p className="text-center text-[15px] font-medium text-[#0a9f5c]">✓ You&apos;re using the Knotfy app. You&apos;re all set.</p>
        ) : kind ? (
          <>
            <p className="mb-4 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-muted">Steps for your {NAMES[kind]}</p>
            <InstallSteps kind={kind} onInstalled={() => setInstalled(true)} />
          </>
        ) : null}
      </section>
      <details className="rounded-[20px] bg-white px-5 py-4 text-[14px] shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        <summary className="cursor-pointer font-medium">Steps for other phones</summary>
        <div className="mt-4 space-y-5">
          <div><p className="mb-2 font-semibold">iPhone (Safari)</p><InstallSteps kind="ios-safari" /></div>
          <div><p className="mb-2 font-semibold">Android (Chrome)</p><InstallSteps kind="android" /></div>
          <div><p className="mb-2 font-semibold">Inside Instagram, TikTok or Facebook</p><InstallSteps kind="in-app" /></div>
        </div>
      </details>
    </div>
  );
}
