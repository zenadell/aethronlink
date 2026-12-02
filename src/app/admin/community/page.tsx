import { requireAdmin } from "@/lib/admin/guard";
import { COMMUNITY, communityLinks } from "@/lib/community";
import { SubmitButton } from "@/components/admin/submit-button";
import { saveCommunity } from "./actions";

export const dynamic = "force-dynamic";

/** Knotfy's WhatsApp channel and socials: shown to sellers in a one-time pop-up and a one-time email. */
export default async function AdminCommunity() {
  await requireAdmin();
  const links = await communityLinks();
  const input = "mt-1 h-10 w-full rounded-[12px] bg-black/[.04] px-3 text-[14px] outline-none focus:bg-black/[.06]";
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold">Community</h1>
        <p className="text-[13.5px] text-muted">Knotfy&apos;s own WhatsApp channel and socials. Sellers see them once in a &ldquo;Join the Knotfy community&rdquo; pop-up (a few days after their page is live) and get one email inviting them to the channel. Leave a box empty to hide it.</p>
      </div>
      <form action={saveCommunity} className="space-y-3 rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        {COMMUNITY.map((c) => (
          <label key={c.key} className="block text-[12.5px] text-muted">{c.name}{c.key === "whatsapp" && <b className="text-ink"> (needed for the pop-up and email)</b>}
            <input name={c.key} defaultValue={links[c.key] ?? ""} placeholder={c.placeholder} className={input} />
          </label>
        ))}
        <SubmitButton className="h-11 w-full rounded-full bg-ink text-[14px] font-semibold text-white" pendingText="Saving…">Save</SubmitButton>
      </form>
    </div>
  );
}
