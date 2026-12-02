import "server-only";
import { createHmac } from "node:crypto";
import { db } from "./db";

/** Knotfy's own WhatsApp channel/group and socials (Admin → Community). Any platform, any number. */
import type { SocialKey } from "./socials";
export type CommunitySocial = { p: SocialKey; url: string };
export type Community = { whatsapp?: string; isGroup: boolean; socials: CommunitySocial[] };
const LEGACY: SocialKey[] = ["instagram", "tiktok", "facebook", "x"];

export async function communityLinks(): Promise<Community> {
  const rows = await db.setting.findMany({ where: { key: { in: ["community:whatsapp", "community:socials", ...LEGACY.map((k) => `community:${k}`)] } } }).catch(() => []);
  const get = (k: string) => rows.find((r) => r.key === `community:${k}`)?.value;
  const whatsapp = get("whatsapp");
  let socials: CommunitySocial[] = [];
  const saved = get("socials");
  if (saved) { try { socials = (JSON.parse(saved) as CommunitySocial[]).filter((x) => x && /^https:\/\//.test(x.url)); } catch {} }
  else socials = LEGACY.map((p) => ({ p, url: get(p) ?? "" })).filter((x) => /^https:\/\//.test(x.url)); // before the list existed
  const wa = whatsapp && /^https:\/\//.test(whatsapp) ? whatsapp : undefined;
  // chat.whatsapp.com = a group (members see each other's numbers); whatsapp.com/channel = a channel (they don't).
  return { whatsapp: wa, isGroup: !!wa && /chat\.whatsapp\.com/i.test(wa), socials };
}

// "Join" taps are recorded (WhatsApp never tells anyone who actually joined a channel), so people who
// tapped Join are never asked again.
const sig = (uid: string) => createHmac("sha256", `${process.env.AUTH_SECRET ?? "dev-insecure-secret"}:community`).update(uid).digest("hex").slice(0, 24);
export const joinUrl = (uid: string) => `${(process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "")}/api/community/join?u=${uid}&s=${sig(uid)}`;
export const validJoin = (uid: string, s: string) => sig(uid) === s;
export async function markJoined(uid: string) {
  const key = `communityjoin:${uid}`;
  await db.setting.upsert({ where: { key }, create: { key, value: new Date().toISOString() }, update: {} }).catch(() => null);
}
export async function hasJoined(uid: string) {
  return !!(await db.setting.findUnique({ where: { key: `communityjoin:${uid}` } }).catch(() => null));
}

/**
 * Daily job: one email to every seller, old and new, inviting them to the WhatsApp channel and Knotfy's
 * socials. Once, ever, and never to someone who already tapped Join (in an email or the pop-up).
 */
export async function sendCommunityInvites(limit = 20) {
  const links = await communityLinks();
  if (!links.whatsapp) return 0;
  const { PLATFORMS } = await import("./socials");
  const place = links.isGroup ? "group" : "channel";
  const users = await db.user.findMany({
    where: { suspendedAt: null, emailTips: true, emailLogs: { none: { kind: "community" } } },
    select: { id: true, email: true, name: true }, take: limit,
  });
  const { sendEmail } = await import("./email");
  const { renderEmail, esc } = await import("./mail/template");
  const follow = links.socials.map((x) => `<a href="${x.url}" style="color:#0a9f5c;font-weight:600;text-decoration:none">${PLATFORMS[x.p]?.name ?? x.p}</a>`).join(" · ");
  let n = 0;
  const joined = new Set((await db.setting.findMany({ where: { key: { in: users.map((u) => `communityjoin:${u.id}`) } }, select: { key: true } })).map((r) => r.key.split(":")[1]));
  for (const u of users) {
    if (joined.has(u.id)) continue;
    const claimed = await db.emailLog.create({ data: { userId: u.id, kind: "community", key: "once" } }).then(() => true).catch(() => false);
    if (!claimed) continue;
    await sendEmail({
      to: u.email,
      subject: `Join the Knotfy WhatsApp ${place}`,
      html: renderEmail({
        preheader: "Tips that bring buyers, new features first, and what other sellers are doing.",
        heading: `Join the Knotfy ${place}`,
        blocks: [
          { type: "p", html: `Hi ${esc(u.name.split(" ")[0] || "there")}, we share short, useful things on our WhatsApp ${place}: tips that bring more buyers, new features before anyone else, and how other sellers set up their pages.` },
          { type: "p", html: links.isGroup ? "You can leave any time." : "It's a channel, so nobody sees your number and there's no group chat noise. Leave any time." },
          ...(follow ? [{ type: "p" as const, html: `You can also follow Knotfy on ${follow}.` }] : []),
        ],
        cta: { label: `Join the ${place}`, url: joinUrl(u.id) },
      }),
    }).catch(() => null);
    n++;
  }
  return n;
}
