import "server-only";
import { db } from "./db";

/** Knotfy's own channel and socials (set in Admin → Community). Empty ones are simply not shown. */
export const COMMUNITY = [
  { key: "whatsapp", name: "WhatsApp channel", placeholder: "https://whatsapp.com/channel/…" },
  { key: "instagram", name: "Instagram", placeholder: "https://instagram.com/knotfy" },
  { key: "tiktok", name: "TikTok", placeholder: "https://tiktok.com/@knotfy" },
  { key: "facebook", name: "Facebook", placeholder: "https://facebook.com/knotfy" },
  { key: "x", name: "X", placeholder: "https://x.com/knotfy" },
] as const;
export type CommunityKey = (typeof COMMUNITY)[number]["key"];

export async function communityLinks(): Promise<Partial<Record<CommunityKey, string>>> {
  const rows = await db.setting.findMany({ where: { key: { in: COMMUNITY.map((c) => `community:${c.key}`) } } }).catch(() => []);
  const out: Partial<Record<CommunityKey, string>> = {};
  for (const r of rows) if (/^https:\/\//.test(r.value)) out[r.key.split(":")[1] as CommunityKey] = r.value;
  return out;
}

/**
 * Daily job: one email per seller (2+ days after their page), inviting them to the WhatsApp channel and
 * Knotfy's socials, so sellers who don't come back to the dashboard still hear what's new. Once, ever.
 */
export async function sendCommunityInvites(limit = 40) {
  const links = await communityLinks();
  if (!links.whatsapp) return 0;
  const users = await db.user.findMany({
    where: { suspendedAt: null, emailTips: true, links: { some: { createdAt: { lt: new Date(Date.now() - 2 * 864e5) } } }, emailLogs: { none: { kind: "community" } } },
    select: { id: true, email: true, name: true }, take: limit,
  });
  const { sendEmail } = await import("./email");
  const { renderEmail, esc } = await import("./mail/template");
  const follow = COMMUNITY.filter((c) => c.key !== "whatsapp" && links[c.key]).map((c) => `<a href="${links[c.key]}" style="color:#0a9f5c;font-weight:600;text-decoration:none">${c.name}</a>`).join(" · ");
  let n = 0;
  for (const u of users) {
    const claimed = await db.emailLog.create({ data: { userId: u.id, kind: "community", key: "once" } }).then(() => true).catch(() => false);
    if (!claimed) continue;
    await sendEmail({
      to: u.email,
      subject: "Join the Knotfy WhatsApp channel",
      html: renderEmail({
        preheader: "Tips that bring buyers, new features first, and what other sellers are doing.",
        heading: "Join the Knotfy channel",
        blocks: [
          { type: "p", html: `Hi ${esc(u.name.split(" ")[0] || "there")}, we share short, useful things on our WhatsApp channel: tips that bring more buyers, new features before anyone else, and how other sellers set up their pages.` },
          { type: "p", html: "It's a channel, so nobody sees your number and there's no group chat noise. Leave any time." },
          ...(follow ? [{ type: "p" as const, html: `You can also follow Knotfy on ${follow}.` }] : []),
        ],
        cta: { label: "Join the channel", url: links.whatsapp },
      }),
    }).catch(() => null);
    n++;
  }
  return n;
}
