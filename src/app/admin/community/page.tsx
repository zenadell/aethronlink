import { requireAdmin } from "@/lib/admin/guard";
import { communityLinks } from "@/lib/community";
import { CommunityForm } from "./form";

export const dynamic = "force-dynamic";

/** Knotfy's WhatsApp channel/group and socials: shown to sellers in a one-time pop-up and a one-time email. */
export default async function AdminCommunity() {
  await requireAdmin();
  const c = await communityLinks();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold">Community</h1>
        <p className="text-[13.5px] text-muted">Knotfy&apos;s own WhatsApp channel (or group) and socials. Every seller sees them once in a &ldquo;Join the Knotfy channel&rdquo; pop-up and gets one invite email; anyone who taps Join isn&apos;t asked again.</p>
      </div>
      <CommunityForm whatsapp={c.whatsapp ?? ""} socials={c.socials} />
    </div>
  );
}
