import "server-only";
import { db } from "./db";

/**
 * What a seller's page is still missing, most important first, with why it matters to them. Used by the
 * personal "next step" emails and the return pop-up; each step opens Profile with the guide on that field.
 */
export type ProgressKey = "message" | "logo" | "photos" | "products" | "bio" | "social" | "checksocial" | "linkinbio" | "promises" | "city";
export const PROGRESS: Record<ProgressKey, { title: (biz: string) => string; why: string; cta: string }> = {
  message: { title: () => "Make every chat start the right way", why: "When a buyer taps \u201cChat on WhatsApp\u201d, your starting message is typed into their chat for them to send you. Right now it reads like you talking, so buyers get confused. Write it as the buyer would, like \u201cHi! I'm interested in your dresses.\u201d", cta: "Fix my message" },
  logo: { title: (b) => `Make ${b} look like the real business it is`, why: "The first thing a buyer sees is your picture, before your name. A logo or clear photo tells them you're a real business. Add yours in a few seconds.", cta: "Add my logo" },
  photos: { title: () => "Let buyers see what you sell before they ask", why: "Buyers decide in seconds. A page with at least 3 photos answers “what do you have?” before they even ask.", cta: "Add photos" },
  products: { title: () => "Get chats from buyers who already know the price", why: "The first message most buyers send is “how much?”. When names and prices are on your page, the buyers who message you are ready to order.", cta: "Add names and prices" },
  bio: { title: (b) => `Help strangers trust ${b} in two lines`, why: "Two lines on what you sell and where you are. It's what Google reads, and what makes a stranger trust you. We can write it for you in one tap.", cta: "Write my description" },
  social: { title: () => "Let buyers check you out in one tap", why: "Before paying, buyers check your Instagram for real posts and followers. Link it so they find it in one tap instead of searching for you.", cta: "Connect my socials" },
  checksocial: { title: () => "Make sure buyers can actually reach your socials", why: "One wrong letter sends buyers to \u201cprofile isn't available\u201d, and they leave. Tap \u201cCheck it opens\u201d next to each link to make sure it opens your real page.", cta: "Check my links" },
  linkinbio: { title: (b) => `Turn every post into buyers for ${b}`, why: "Every post you make sends people to your bio. With your Knotfy link there, one tap shows them your products, prices and WhatsApp button, and Knotfy tells you which post brought each chat.", cta: "Show me how" },
  promises: { title: () => "Stop answering \u201cdo you deliver?\u201d in every chat", why: "“Do you deliver to Abuja? How do I pay?” Answer it once on your page and skip that back-and-forth in every chat.", cta: "Add my details" },
  city: { title: () => "Get found by buyers near you", why: "Buyers trust a seller they can place, and people near you can find you on Google. It takes one word.", cta: "Add my city" },
};
const ORDER: ProgressKey[] = ["message", "logo", "photos", "products", "bio", "social", "checksocial", "linkinbio", "promises", "city"];

export async function pageProgress(linkId: string) {
  const l = await db.link.findUnique({
    where: { id: linkId },
    select: { title: true, message: true, bio: true, city: true, socials: true, instagram: true, tiktok: true, deliveryTime: true, deliveryAreas: true, paymentMethods: true, refundPolicy: true, photos: { select: { kind: true, name: true, price: true } } },
  });
  if (!l) return null;
  const { readSocials } = await import("./socials");
  const photos = l.photos.filter((p) => p.kind === "photo");
  const socials = readSocials(l.socials, { instagram: l.instagram ?? undefined, tiktok: l.tiktok ?? undefined });
  const [okRow, missRow, bioRow, bioChats] = await Promise.all([
    db.setting.findUnique({ where: { key: `socialok:${linkId}` } }),
    db.setting.findUnique({ where: { key: `socialcheck:${linkId}` } }),
    db.setting.findUnique({ where: { key: `biolink:${linkId}` } }),
    db.handoff.count({ where: { linkId, isBot: false, channel: { key: { in: ["ig", "tt", "fb", "x"] } } } }),
  ]);
  const list = (v?: string) => { try { return v ? (JSON.parse(v) as string[]) : []; } catch { return []; } };
  const confirmed = list(okRow?.value), flagged = list(missRow?.value);
  const { VERIFIABLE } = await import("./social-check");
  const { sellerVoice } = await import("./message-check");
  const done: Record<ProgressKey, boolean> = {
    message: !sellerVoice(l.message),
    logo: l.photos.some((p) => p.kind === "logo"),
    photos: photos.length >= 3,
    products: photos.filter((p) => p.name && p.price != null).length >= 2,
    bio: l.bio.trim().length >= 40,
    social: socials.length > 0,
    // Every link either checked by us (YouTube, Telegram, websites) or opened by the seller, and none not found.
    checksocial: socials.length > 0 && flagged.length === 0 && socials.every((x) => VERIFIABLE.includes(x.p) || confirmed.includes(`${x.p}:${x.h}`)),
    // They said they added it, or buyers are already arriving from a bio link.
    linkinbio: !!bioRow || bioChats > 0,
    promises: [l.deliveryTime, l.deliveryAreas, l.paymentMethods, l.refundPolicy].some((v) => v.trim().length > 0),
    city: l.city.trim().length >= 2,
  };
  const missing = ORDER.filter((k) => !done[k]);
  return { business: l.title, message: l.message, missing, next: missing[0] ?? null, done: ORDER.length - missing.length, total: ORDER.length };
}

const app = () => (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
export const guideHref = (k: ProgressKey, fromEmail = false) => {
  const tail = fromEmail ? `from=email&nudge=${k}` : "";
  if (k === "linkinbio") return `/dashboard/bio-link${tail ? `?${tail}` : ""}`;
  if (k === "message") return `/dashboard/fix/message${tail ? `?${tail}` : ""}`;
  return `/dashboard/profile?guide=${k === "checksocial" ? "social" : k}${tail ? `&${tail}` : ""}`;
};

/**
 * Sends one seller their next-step email: the most important missing thing, why it matters, and a button
 * that opens Profile with the guide on that exact field. Each step is emailed at most twice (a week apart),
 * and a seller gets at most one of these every 2 days. `force` (admin testing) skips the spacing.
 */
export async function sendNextStep(userId: string, force = false): Promise<{ sent: boolean; step?: ProgressKey; reason?: string }> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, emailTips: true, suspendedAt: true, links: { select: { id: true }, orderBy: { createdAt: "asc" }, take: 1 } } });
  if (!u || u.suspendedAt || !u.links[0]) return { sent: false, reason: "no page" };
  if (!u.emailTips && !force) return { sent: false, reason: "tips emails off" };
  const prog = await pageProgress(u.links[0].id);
  if (!prog?.next) return { sent: false, reason: "page complete" };
  const logs = await db.emailLog.findMany({ where: { userId, kind: { startsWith: "progress_" } }, orderBy: { sentAt: "desc" } });
  if (!force && logs[0] && Date.now() - logs[0].sentAt.getTime() < 2 * 864e5) return { sent: false, reason: "emailed recently" };
  // The first missing step that hasn't had its 2 emails yet (a week apart).
  const step = prog.missing.find((k) => {
    const mine = logs.filter((l) => l.kind === `progress_${k}`);
    return mine.length === 0 || (mine.length === 1 && Date.now() - mine[0].sentAt.getTime() > 7 * 864e5) || force;
  });
  if (!step) return { sent: false, reason: "all steps already emailed" };
  const s = PROGRESS[step];
  const first = u.name.split(" ")[0] || "there";
  const { sendEmail } = await import("./email");
  const { renderEmail, esc } = await import("./mail/template");
  const r = await sendEmail({
    to: u.email,
    subject: s.title(prog.business),
    html: renderEmail({
      preheader: s.why,
      heading: s.title(prog.business),
      blocks: [
        { type: "p", html: `Hi ${esc(first)}, your page is ${prog.done} of ${prog.total} steps done. Here's the one that will make the biggest difference next.` },
        { type: "p", html: esc(s.why) },
        ...(step === "message" && prog.message ? [{ type: "note" as const, html: `Right now buyers send you: <b>\u201c${esc(prog.message.slice(0, 160))}\u201d</b>` }] : []),
        { type: "p", html: "Tap the button and we'll take you straight to the right spot and show you what to do. It takes about a minute." },
      ],
      cta: { label: s.cta, url: `${app()}${guideHref(step, true)}` },
      footnote: "You're getting this because you have a page on Knotfy. Tips emails can be turned off in Settings.",
    }),
  }).catch(() => null);
  if (!r || !("ok" in r) || !r.ok) return { sent: false, reason: "email failed" };
  const n = logs.filter((l) => l.kind === `progress_${step}`).length + 1;
  await db.emailLog.create({ data: { userId, kind: `progress_${step}`, key: `${n}-${Date.now()}` } }).catch(() => null);
  return { sent: true, step };
}

/** Daily job: next-step emails for sellers whose pages are unfinished (page made at least a day ago). */
export async function sendProgressNudges(limit = 30) {
  const users = await db.user.findMany({
    where: { suspendedAt: null, emailTips: true, links: { some: { createdAt: { lt: new Date(Date.now() - 864e5) } } } },
    select: { id: true }, orderBy: { createdAt: "desc" }, take: 400,
  });
  let sent = 0;
  for (const u of users) {
    if (sent >= limit) break;
    if ((await sendNextStep(u.id).catch(() => ({ sent: false }))).sent) sent++;
  }
  return sent;
}
