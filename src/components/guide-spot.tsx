"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { recordNudgeClick } from "@/app/dashboard/progress-actions";

/**
 * "Guide me": a link like /dashboard/profile?guide=motto scrolls to that field, highlights it, puts the
 * cursor in it and shows a short tip, so a seller never has to hunt for where something is.
 */
const TIPS: Record<string, string> = {
  motto: "Type a short line, like “Beauty, lifestyle and more”, then tap Save changes at the bottom.",
  logo: "Tap the round picture to add your logo or a clear photo of you. Tap the big banner to add a cover.",
  photos: "Tap “Add photo” to add your products. Then tap each photo to add its name and price.",
  products: "Tap a product photo to add its name and price.",
  bio: "Tap “Write it from my page” and we'll write your description from your products. Then tap Save changes.",
  city: "Type your city, like “Lekki, Lagos”, then tap Save changes at the bottom.",
  category: "Pick what you sell. If it's not listed, choose “Something else” and type it.",
  social: "Add your Instagram or TikTok username, tap Save, then tap \u201cCheck it opens\u201d to make sure it opens your real page.",
  message: "This is what a buyer sends you when they tap Chat on WhatsApp. Write it as the buyer, or tap \u201cUse this message\u201d. Then tap Save.",
  reviews: "After a sale, tap \u201cAsk a buyer on WhatsApp\u201d and send it to your buyer. Their review shows on your page.",
  promises: "Fill in how long delivery takes, where you deliver, how buyers pay and your refund rule. Then tap Save changes.",
};
const ALIAS: Record<string, string> = { products: "photos" };

export function GuideSpot() {
  const params = useSearchParams();
  const key = params.get("guide") ?? "";
  const [tip, setTip] = useState<string | null>(null);
  // Came from a next-step email: don't also show that step as a pop-up.
  useEffect(() => {
    const n = params.get("nudge");
    if (params.get("from") !== "email" || !n) return;
    try { localStorage.setItem(`kn-progress-skip:${n}`, String(Date.now())); } catch {}
    void recordNudgeClick(n).catch(() => null);
  }, [params]);
  useEffect(() => {
    if (!key || !TIPS[key]) return;
    const t = setTimeout(() => {
      const el = document.getElementById(`guide-${ALIAS[key] ?? key}`);
      if (!el) return;
      const target = (el.nextElementSibling && el.childElementCount === 0 ? el.nextElementSibling : el) as HTMLElement;
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.add("kn-guide-glow");
      setTip(TIPS[key]);
      const input = target.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select");
      if (input && key !== "logo" && key !== "photos" && key !== "products" && key !== "bio") setTimeout(() => input.focus({ preventScroll: true }), 600);
      setTimeout(() => target.classList.remove("kn-guide-glow"), 7000);
    }, 500);
    return () => clearTimeout(t);
  }, [key]);
  // The tip has done its job once they tap something: get it out of the way (it would cover the form).
  useEffect(() => {
    if (!tip) return;
    const hide = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest("[data-guide-tip]")) setTip(null); };
    const t = setTimeout(() => document.addEventListener("pointerdown", hide), 400);
    return () => { clearTimeout(t); document.removeEventListener("pointerdown", hide); };
  }, [tip]);
  if (!tip) return null;
  return (
    <div data-guide-tip className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+138px)] z-50 mx-auto max-w-[440px] lg:bottom-24">
      <div className="flex items-start gap-3 rounded-[18px] bg-[#0b1a12] px-4 py-3.5 text-white shadow-[0_20px_50px_-20px_rgba(0,0,0,.6)]">
        <span className="mt-0.5 text-[16px]">👉</span>
        <p className="flex-1 text-[14px] leading-snug">{tip}</p>
        <button type="button" onClick={() => setTip(null)} aria-label="Close tip" className="text-white/60">✕</button>
      </div>
    </div>
  );
}
