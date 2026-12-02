import { requireUser } from "@/lib/auth";
import { communityLinks } from "@/lib/community";
import { PLATFORMS } from "@/lib/socials";
import { SocialIcon } from "@/components/social-icon";

export const metadata = { title: "Knotfy community · Knotfy" };

/** Always reachable: Knotfy's WhatsApp channel (or group) and socials, for updates, tips and help. */
export default async function CommunityPage() {
  await requireUser();
  const c = await communityLinks();
  const place = c.isGroup ? "group" : "channel";
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <p className="text-[13px] font-medium text-brand">Community</p>
        <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.02em]">Stay close to Knotfy</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">New features first, short tips that bring more buyers, and how other sellers set up their pages.</p>
      </div>
      {c.whatsapp && (
        <a href="/api/community/join" target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 rounded-[24px] bg-[#0b3d26] p-5 text-white transition hover:brightness-110">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#25d366] text-[#06140c]">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z" /></svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold">Join the Knotfy WhatsApp {place}</span>
            <span className="block text-[13.5px] text-white/70">{c.isGroup ? "Updates and tips, and other sellers to learn from." : "Updates and tips. Nobody sees your number."}</span>
          </span>
          <span aria-hidden className="text-[20px]">→</span>
        </a>
      )}
      {c.socials.length > 0 && (
        <section className="rounded-[24px] bg-white p-2 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
          {c.socials.map((x) => (
            <a key={x.p} href={x.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3.5 rounded-[18px] px-3 py-3 transition hover:bg-black/[.03]">
              <SocialIcon p={x.p} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">Follow Knotfy on {PLATFORMS[x.p].name}</span>
                <span className="block truncate text-[12.5px] text-muted">{x.url.replace(/^https?:\/\/(www\.)?/, "")}</span>
              </span>
              <span aria-hidden className="text-muted">↗</span>
            </a>
          ))}
        </section>
      )}
      {!c.whatsapp && c.socials.length === 0 && <p className="text-[14px] text-muted">Coming soon.</p>}
    </div>
  );
}
