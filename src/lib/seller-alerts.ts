import "server-only";
import { db } from "./db";
import { PLATFORMS, readSocials, type SocialKey } from "./socials";

/**
 * Two messages that keep a seller's page working for them, each sent once (dashboard pop-up + email):
 *  - "You're on Google": the exact words to search (a plain name often competes with other businesses).
 *  - "Your <platform> link doesn't open": a social link buyers tap that leads nowhere, with a button to fix it.
 */
const APP = () => (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");

/** The search most likely to show their page first: the business name plus their main city. */
export function googleQuery(title: string, city: string) {
  const place = city.split(/[,/]/)[0]?.trim();
  return [title.trim(), place].filter(Boolean).join(" ");
}

export async function tellOnGoogle(linkId: string, query: string): Promise<{ ok?: string; error?: string }> {
  const link = await db.link.findUnique({ where: { id: linkId }, select: { id: true, title: true, slug: true, user: { select: { id: true, email: true, name: true, emailTips: true } } } });
  if (!link) return { error: "Page not found." };
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return { error: "Type what they should search." };
  const key = `google:live:${link.id}`;
  if (await db.setting.findUnique({ where: { key } })) return { error: "Already told." };
  const search = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
  await db.userNotice.create({ data: { userId: link.user.id, title: `${link.title} is on Google`, body: `Buyers can now find your page on Google. Search “${q}” and you'll see it. Tell your customers to search the same words.`, ctaLabel: "See it on Google", ctaHref: search } });
  const { deliver } = await import("./mail");
  const { esc } = await import("./mail/template");
  await deliver(link.user, "google_live", link.id, `${link.title} is on Google`, {
    preheader: `Search “${q}” and you'll see your page.`,
    heading: "Buyers can find you on Google",
    blocks: [
      { type: "p", html: `When someone searches for <b>${esc(link.title)}</b>, your Knotfy page can now show up, with your products, your prices and your WhatsApp button.` },
      { type: "big", label: "Search this on Google", value: q },
      { type: "p", html: "Tell your customers to search the same words, and keep your link in your Instagram and TikTok bio: the more your own profiles point to your page, the higher Google puts it." },
    ],
    cta: { label: "See it on Google", url: search },
  }).catch(() => null);
  await db.setting.create({ data: { key, value: JSON.stringify({ q, at: new Date().toISOString() }) } });
  return { ok: `Told ${link.title}: search “${q}”.` };
}

/** Tell a seller one of their social links leads nowhere (once per handle; fixing it to a new handle resets). */
export async function tellBrokenSocial(linkId: string, p: SocialKey, h: string, how: "checked" | "auto"): Promise<{ ok?: string; error?: string }> {
  const link = await db.link.findUnique({ where: { id: linkId }, select: { id: true, title: true, socials: true, instagram: true, tiktok: true, user: { select: { id: true, email: true, name: true, emailTips: true } } } });
  if (!link) return { error: "Page not found." };
  if (!readSocials(link.socials, { instagram: link.instagram ?? undefined, tiktok: link.tiktok ?? undefined }).some((s) => s.p === p && s.h === h)) return { error: "That link isn't on their page any more." };
  const key = `socialbad:${link.id}:${p}:${h.toLowerCase()}`;
  if (await db.setting.findUnique({ where: { key } })) return { error: "Already told about this link." };
  const P = PLATFORMS[p];
  const shown = P.show(h);
  const why = p === "tiktok" ? "It's usually one wrong letter, or the account is set to private." : "It's usually one wrong letter.";
  const body = `Buyers who tap ${P.name} on your page don't reach your account: ${shown} doesn't open a ${p === "tiktok" ? "public" : "real"} ${P.name} page${how === "checked" ? " (we checked)" : ""}. ${why} Fix it in 30 seconds so buyers can see your posts and trust you.`;
  await db.userNotice.create({ data: { userId: link.user.id, title: `Your ${P.name} link doesn't open`, body, ctaLabel: "Fix my link", ctaHref: "/dashboard/profile?guide=social" } });
  const { deliver } = await import("./mail");
  const { esc } = await import("./mail/template");
  await deliver(link.user, "social_broken", `${link.id}:${p}:${h.toLowerCase()}`, `Your ${P.name} link doesn't open`, {
    preheader: `${shown} on your Knotfy page leads nowhere. Fix it in 30 seconds.`,
    heading: `Buyers can't reach your ${P.name}`,
    blocks: [
      { type: "p", html: `Before they pay, many buyers tap your ${esc(P.name)} to see your posts and followers. On ${esc(link.title)}'s page, that link leads to a page that doesn't exist.` },
      { type: "big", label: `${P.name} on your page now`, value: shown },
      { type: "p", html: `Check the spelling against your real account (copy it from your profile if you can)${p === "tiktok" ? " and make sure the account is public" : ""}, tap Save, then tap “Check it opens” to make sure it lands on your page.` },
    ],
    cta: { label: "Fix my link", url: `${APP()}/dashboard/profile?guide=social` },
  }).catch(() => null);
  await db.setting.create({ data: { key, value: new Date().toISOString() } });
  return { ok: `Told ${link.title} their ${P.name} (${shown}) doesn't open.` };
}

/** Daily: check the links we can verify from outside (YouTube, Telegram, websites) and tell sellers about dead ones. */
export async function checkSellerSocials(limit = 60) {
  const { checkSocial, VERIFIABLE } = await import("./social-check");
  const links = await db.link.findMany({ where: { status: "active", user: { suspendedAt: null } }, select: { id: true, socials: true, instagram: true, tiktok: true }, orderBy: { updatedAt: "desc" }, take: 500 });
  let checked = 0, told = 0;
  for (const l of links) {
    for (const s of readSocials(l.socials, { instagram: l.instagram ?? undefined, tiktok: l.tiktok ?? undefined })) {
      if (!VERIFIABLE.includes(s.p) || checked >= limit) continue;
      if (await db.setting.findUnique({ where: { key: `socialbad:${l.id}:${s.p}:${s.h.toLowerCase()}` } })) continue;
      checked++;
      if ((await checkSocial(s.p, s.h).catch(() => "unknown")) === "missing" && (await tellBrokenSocial(l.id, s.p, s.h, "auto")).ok) told++;
    }
  }
  return { checked, told };
}
