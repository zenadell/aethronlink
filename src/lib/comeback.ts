import "server-only";
import { db } from "./db";

/**
 * Sellers who haven't opened their dashboard for a week: one personal email with what happened while
 * they were away (buyer chats) and the single most useful thing to do next. At most every 14 days,
 * 3 times in all; it resets as soon as they come back (their next absence starts a fresh count).
 */
export async function sendComebacks(limit = 20) {
  const weekAgo = new Date(Date.now() - 7 * 864e5);
  const users = await db.user.findMany({
    where: { suspendedAt: null, emailTips: true, role: "user", createdAt: { lt: weekAgo }, OR: [{ lastSeenAt: { lt: weekAgo } }, { lastSeenAt: null }] },
    select: { id: true, email: true, name: true, lastSeenAt: true, links: { select: { id: true, title: true }, orderBy: { createdAt: "asc" }, take: 1 } },
    take: 300,
  });
  const app = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
  const { sendEmail } = await import("./email");
  const { renderEmail, esc } = await import("./mail/template");
  const { pageProgress, PROGRESS, guideHref } = await import("./page-progress");
  let n = 0;
  for (const u of users) {
    if (n >= limit) break;
    // Only emails since they were last here count, so coming back resets the limit.
    const since = u.lastSeenAt ?? new Date(0);
    const sent = await db.emailLog.findMany({ where: { userId: u.id, kind: "comeback", sentAt: { gt: since } }, orderBy: { sentAt: "desc" } });
    if (sent.length >= 3 || (sent[0] && Date.now() - sent[0].sentAt.getTime() < 14 * 864e5)) continue;
    const first = u.name.split(" ")[0] || "there";
    const link = u.links[0];
    let subject: string, heading: string, blocks: { type: "p"; html: string }[], cta: { label: string; url: string };
    if (!link) {
      subject = "Your Knotfy page is 2 minutes away";
      heading = "Your page isn't live yet";
      blocks = [
        { type: "p", html: `Hi ${esc(first)}, you signed up but your page isn't live yet, so buyers can't find you.` },
        { type: "p", html: "It's four quick questions: your business name, WhatsApp number, what you sell and a few photos. We even name your products for you." },
      ];
      cta = { label: "Create my page", url: `${app}/dashboard/links/new` };
    } else {
      const chats = await db.handoff.count({ where: { linkId: link.id, isBot: false, occurredAt: { gt: since } } });
      const prog = await pageProgress(link.id).catch(() => null);
      const next = prog?.next ?? null;
      subject = chats > 0 ? `${chats} ${chats === 1 ? "buyer" : "buyers"} chatted with ${link.title} while you were away` : `${link.title} misses you`;
      heading = chats > 0 ? `${chats} ${chats === 1 ? "buyer" : "buyers"} reached out` : "Your page is still working for you";
      blocks = [
        { type: "p", html: chats > 0
          ? `Hi ${esc(first)}, since you were last here, ${chats} ${chats === 1 ? "buyer" : "buyers"} tapped your Knotfy link and opened a chat with you on WhatsApp. Open your dashboard to see where they came from, and log the sales so you know what's working.`
          : `Hi ${esc(first)}, it's been a while. Your page is live and ready, but buyers only find it when your link is out there.` },
        ...(next ? [{ type: "p" as const, html: `<b>One thing that will help most right now:</b> ${esc(PROGRESS[next].title(link.title).toLowerCase())}. ${esc(PROGRESS[next].why)}` }] : [{ type: "p" as const, html: "Share your link on your Status today; every post is a new chance to be found." }]),
      ];
      cta = next ? { label: PROGRESS[next].cta, url: `${app}${guideHref(next, true)}` } : { label: "Open my dashboard", url: `${app}/dashboard` };
    }
    const claimed = await db.emailLog.create({ data: { userId: u.id, kind: "comeback", key: String(Date.now()) } }).then(() => true).catch(() => false);
    if (!claimed) continue;
    await sendEmail({ to: u.email, subject, html: renderEmail({ preheader: blocks[0].html.replace(/<[^>]+>/g, "").slice(0, 120), heading, blocks, cta }) }).catch(() => null);
    n++;
  }
  return n;
}
