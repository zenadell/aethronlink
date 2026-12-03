import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CopyButton } from "@/components/admin/copy-button";
import { GuideSpot } from "@/components/guide-spot";
import { SocialIcon } from "@/components/social-icon";
import { SubmitButton } from "@/components/admin/submit-button";
import { markBioLink } from "./actions";

export const metadata = { title: "Put your link in your bio · Knotfy" };

/** Step by step: where to paste the Knotfy link on each platform (each has its own tracked link). */
export default async function BioLinkPage() {
  const user = await requireUser();
  const link = await db.link.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, select: { slug: true, title: true } });
  if (!link) redirect("/dashboard/links/new");
  const host = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const places = [
    { p: "instagram" as const, name: "Instagram", url: `${host}/${link.slug}/ig`, steps: ["Open Instagram and go to your profile", "Tap Edit profile, then Links, then Add external link", "Paste your link and tap Done"] },
    { p: "tiktok" as const, name: "TikTok", url: `${host}/${link.slug}/tt`, steps: ["Open TikTok and go to your profile", "Tap Edit profile, then Website (if you don't see Website, paste it into your Bio text instead)", "Paste your link and save"] },
    { p: "facebook" as const, name: "Facebook", url: `${host}/${link.slug}/fb`, steps: ["Open your Facebook Page", "Tap Edit details (or About), then Website", "Paste your link and save"] },
  ];
  const status = `${host}/${link.slug}/status`;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Suspense><GuideSpot /></Suspense>
      <div>
        <p className="text-[13px] font-medium text-brand">Your link</p>
        <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.02em]">Put your link where buyers look</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">Every post you make sends people to your bio. With your Knotfy link there, one tap shows them your products, prices and WhatsApp button. Each place has its own link, so Knotfy can tell you which one brought each chat.</p>
      </div>
      {places.map((x) => (
        <section key={x.p} className="rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
          <div className="flex items-center gap-3">
            <SocialIcon p={x.p} size={36} />
            <p className="text-[16px] font-semibold">{x.name}</p>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-[14px] bg-black/[.04] py-1.5 pl-3.5 pr-1.5">
            <span className="min-w-0 flex-1 truncate font-mono text-[13.5px]">{x.url}</span>
            <span data-tour="copy" className="shrink-0"><CopyButton text={`https://${x.url}`} label="Copy" className="h-9 shrink-0 rounded-full bg-ink px-4 text-[13px] font-semibold text-white" /></span>
          </div>
          <ol className="mt-3 space-y-1.5 text-[14px] text-ink-2">
            {x.steps.map((st, i) => <li key={st} className="flex gap-2.5"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand">{i + 1}</span>{st}</li>)}
          </ol>
        </section>
      ))}
      <section className="rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        <p className="text-[16px] font-semibold">WhatsApp Status</p>
        <p className="mt-1 text-[14px] text-muted">When you post products on your Status, add this link to the post so buyers can see everything and order.</p>
        <div className="mt-3 flex items-center gap-2 rounded-[14px] bg-black/[.04] py-1.5 pl-3.5 pr-1.5">
          <span className="min-w-0 flex-1 truncate font-mono text-[13.5px]">{status}</span>
          <CopyButton text={`https://${status}`} label="Copy" className="h-9 shrink-0 rounded-full bg-ink px-4 text-[13px] font-semibold text-white" />
        </div>
      </section>
      <form action={markBioLink}>
        <SubmitButton className="h-12 w-full rounded-full bg-[#0a9f5c] text-[15px] font-semibold text-white" pendingText="Saving…">I&apos;ve added my link</SubmitButton>
      </form>
    </div>
  );
}
