"use client";
import { StatusSheet } from "./status-sheet";
import { draftUrl } from "@/lib/preview-draft";
import { DEFAULT_DESIGN, type PageDesign } from "@/lib/page-design";

/** A small, non-clickable phone showing the seller's real page with a given look. */
function MiniPhone({ src, label, badge, strong }: { src: string; label: string; badge?: string; strong?: boolean }) {
  return (
    <figure className="min-w-0">
      <div className={`relative rounded-[22px] bg-[#0f1411] p-[5px] ${strong ? "shadow-[0_12px_30px_-10px_rgba(0,0,0,.45)]" : ""}`}>
        <div className="relative aspect-[361/700] overflow-hidden rounded-[17px] bg-[#f7f7f5]">
          <iframe src={src} title={label} tabIndex={-1} aria-hidden className="pointer-events-none absolute left-0 top-0 h-[769px] w-[361px] origin-top-left border-0 [transform:scale(var(--k))]" style={{ ["--k" as string]: "0.415" }} />
        </div>
      </div>
      <figcaption className={`mt-1.5 text-[11.5px] ${strong ? "font-medium text-ink-2" : "text-muted"}`}>{badge ? <span className="mr-1 rounded-full bg-ink px-1.5 py-px text-[10px] font-semibold text-white">{badge}</span> : null}{label}</figcaption>
    </figure>
  );
}

const COPY = {
  business: {
    title: "Your page on Business",
    points: ["✦ No Knotfy branding: buyers see only your brand", "✦ Gradient background in your colours", "✦ Everything you already have in Pro"],
    cta: "Upgrade to Business",
  },
  pro: {
    title: "Make your page your own",
    points: ["✦ 11 colour themes in light or dark", "✦ Your font, buttons, button text and an announcement bar", "✦ Your sections, in your order"],
    cta: "Upgrade to Pro",
  },
} as const;

/**
 * "See it on your page": the seller's real profile as it is now, next to the same profile on the
 * plan above, so they judge the upgrade on their own business instead of a stock example.
 */
export function PageUpsell({ open, onClose, target, mine, previewHref, current }: { open: boolean; onClose: () => void; target: "pro" | "business"; mine: PageDesign; previewHref: string; current: "Starter" | "Pro" }) {
  const better: PageDesign = target === "business"
    ? { ...mine, hideBranding: true, gradientBg: true }
    : { ...DEFAULT_DESIGN, theme: "jade", mode: "dark", font: "elegant", cta: mine.cta || "Order on WhatsApp" };
  const c = COPY[target];
  return (
    <StatusSheet open={open} state="success" onClose={onClose} title={c.title}
      icon={open ? (
        <div className="grid grid-cols-2 gap-3 text-left">
          <MiniPhone src={current === "Starter" ? previewHref : draftUrl(previewHref, { design: mine })} label={`Yours now · ${current}`} />
          <MiniPhone src={draftUrl(previewHref, { design: better, as: target })} label={target === "business" ? "No Knotfy bar, gradient" : "Example look"} badge={target === "business" ? "✦ Business" : "✦ Pro"} strong />
        </div>
      ) : undefined}
      body={<ul className="mt-1 space-y-1 text-left text-[13px] leading-snug">{c.points.map((p) => <li key={p}>{p}</li>)}</ul>}
      actions={[{ label: "Maybe later" }, { label: c.cta, href: "/dashboard/billing", primary: true }]} />
  );
}
