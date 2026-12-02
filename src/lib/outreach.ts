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

export const DEFAULTS: Record<Audience, { subject: string; body: string }> = {
  wl_noacct: {
    subject: "{name} is still waiting for you",
    body: "Hi {first},\n\nIt's Tim, the founder of Knotfy. You joined our waiting list, so I wanted to reach out myself.\n\n{name_line}It takes about 2 minutes: sign up with this email, add your WhatsApp number and a few photos, and your business gets its own professional page with your products, socials and a WhatsApp order button. Here's what other sellers have made:\n\n{showcase}\n\nStart here: {signup}\n\nIf anything is confusing, just reply to this email and I'll help you set it up.\n\nTim\nFounder, Knotfy",
  },
  wl_nopage: {
    subject: "{first}, one step left on Knotfy",
    body: "Hi {first},\n\nIt's Tim, the founder of Knotfy. Thanks for signing up! Your page isn't live yet, so buyers can't see it.\n\n{name_line}Add your WhatsApp number and a few photos and it's done, in about 2 minutes: {dashboard}\n\nStuck anywhere? Reply to this email and I'll help.\n\nTim\nFounder, Knotfy",
  },
  nopage: {
    subject: "{first}, your Knotfy page isn't live yet",
    body: "Hi {first},\n\nIt's Tim, the founder of Knotfy. You created an account, but your page isn't live yet, so buyers can't find it.\n\nAdd your business name, WhatsApp number and a few photos, and it's done in about 2 minutes: {dashboard}\n\nStuck anywhere? Reply to this email and I'll help.\n\nTim\nFounder, Knotfy",
  },
};

export function fill(t: string, r: Recipient, app: string) {
  return t
    .replaceAll("{first}", r.first)
    .replaceAll("{name_line}", r.handle ? `Your name knotfy.com/${r.handle} is still saved for you. ` : "")
    .replaceAll("{name}", r.handle ? `knotfy.com/${r.handle}` : "your Knotfy page")
    .replaceAll("{signup}", `${app}/signup${r.handle ? `?claim=${r.handle}` : ""}`)
    .replaceAll("{dashboard}", `${app}/dashboard/links/new`);
}
