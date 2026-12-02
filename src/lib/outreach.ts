import "server-only";
import { db } from "./db";

/** Who an Outreach email can go to, worked out fresh each time. */
export type Audience = "wl_noacct" | "wl_nopage" | "nopage";
export const AUDIENCES: Record<Audience, string> = {
  wl_noacct: "Waiting list: no account yet",
  wl_nopage: "Waiting list: account, no page yet",
  nopage: "Everyone with an account but no page",
};
export type Recipient = { email: string; first: string; handle: string; last: string | null };

// The waiting list never asked for names, and guesses from email addresses read badly ("Hi Gabzzynwa"),
// so people without an account are greeted "Hi there".
const guessFirst = (_email: string) => "there";

export async function recipients(a: Audience): Promise<Recipient[]> {
  let out: Omit<Recipient, "last">[] = [];
  if (a === "nopage") {
    const users = await db.user.findMany({ where: { role: "user", suspendedAt: null, links: { none: {} }, createdAt: { lt: new Date(Date.now() - 2 * 36e5) } }, select: { email: true, name: true }, take: 500 });
    const wl = await db.waitlist.findMany({ where: { email: { in: users.map((u) => u.email.toLowerCase()) } }, select: { email: true, handle: true } });
    out = users.map((u) => ({ email: u.email, first: u.name.split(" ")[0] || guessFirst(u.email), handle: wl.find((w) => w.email === u.email.toLowerCase())?.handle ?? "" }));
  } else {
    const wl = await db.waitlist.findMany({ where: { source: { not: "tester" } }, select: { email: true, handle: true }, orderBy: { createdAt: "asc" }, take: 1000 });
    const users = await db.user.findMany({ where: { email: { in: wl.map((w) => w.email) } }, select: { email: true, name: true, _count: { select: { links: true } } } });
    const by = new Map(users.map((u) => [u.email.toLowerCase(), u]));
    out = wl.filter((w) => (a === "wl_noacct" ? !by.has(w.email) : by.has(w.email) && by.get(w.email)!._count.links === 0))
      .map((w) => ({ email: w.email, first: by.get(w.email)?.name.split(" ")[0] || guessFirst(w.email), handle: w.handle }));
  }
  const seen = await db.setting.findMany({ where: { key: { in: out.map((r) => `outreach:${r.email.toLowerCase()}`) } } });
  return out.map((r) => ({ ...r, last: seen.find((s) => s.key === `outreach:${r.email.toLowerCase()}`)?.value ?? null }));
}

// Written with the seller as the hero: every line is about what changes for THEM (buyers trusting them,
// fewer questions, more orders), not about Knotfy's features.
export const DEFAULTS: Record<Audience, { subject: string; body: string }> = {
  wl_noacct: {
    subject: "Let buyers trust you before you say a word",
    body: "Hi {first},\n\nIt's Tim, the founder of Knotfy.\n\nPicture your next post. Someone sees it, taps one link, and instantly sees your products, your prices, your Instagram and how long you've been selling. No \u201csend me your catalogue\u201d. No \u201care you real?\u201d. They tap Order on WhatsApp, and the chat that reaches you is from a buyer who's ready to pay.\n\nThat's your Knotfy page. {name_line}It takes about 2 minutes from your phone, and we even name your products for you.\n\nHere's what sellers like you have already made:\n\n{showcase}\n\nStart here: {signup}\n\nAny questions, just reply. I read every email.\n\nTim\nFounder, Knotfy",
  },
  wl_nopage: {
    subject: "Your buyers can't find you yet",
    body: "Hi {first},\n\nIt's Tim, the founder of Knotfy. You signed up, but your page isn't live yet, so the people who see your posts still can't see your products, your prices or that you're real.\n\n{name_line}Two minutes from now, they could. Add your WhatsApp number and a few photos, and every post you make starts sending you buyers who already trust you.\n\nHere's what sellers like you have made:\n\n{showcase}\n\nFinish here: {dashboard}\n\nStuck anywhere? Reply and I'll help you set it up.\n\nTim\nFounder, Knotfy",
  },
  nopage: {
    subject: "Your buyers can't find you yet",
    body: "Hi {first},\n\nIt's Tim, the founder of Knotfy. You created an account, but your page isn't live yet, so buyers who see your posts still have to ask for your prices and wonder if you're real.\n\nTwo minutes from now, they won't. Add your business name, WhatsApp number and a few photos, and every post starts sending you buyers who are ready to order.\n\nHere's what sellers like you have made:\n\n{showcase}\n\nFinish here: {dashboard}\n\nStuck anywhere? Reply and I'll help you set it up.\n\nTim\nFounder, Knotfy",
  },
};

export function fill(t: string, r: Recipient, app: string) {
  return t
    .replaceAll("{first}", r.first)
    .replaceAll("{name_line}", r.handle ? `Your name knotfy.com/${r.handle} is still saved for you, so yours can go live today. ` : "")
    .replaceAll("{name}", r.handle ? `knotfy.com/${r.handle}` : "your Knotfy page")
    .replaceAll("{signup}", `${app}/signup${r.handle ? `?claim=${r.handle}` : ""}`)
    .replaceAll("{dashboard}", `${app}/dashboard/links/new`);
}
