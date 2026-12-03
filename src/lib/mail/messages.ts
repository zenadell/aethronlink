import "server-only";
import { db } from "../db";
import { fmtMoney } from "../money";
import { access, isInterval, isTier, price, tierName } from "../plans";
import { signToken, pwFingerprint } from "../tokens";
import { appUrl, deliver, founder, team, type MailUser } from "./index";
import { esc, type EmailContent } from "./template";

const first = (name: string) => esc(name.split(" ")[0] || "there");
const host = () => appUrl().replace(/^https?:\/\//, "");

/* ── Account ── */

export async function sendVerifyEmail(u: MailUser, claim = "") {
  const t = await signToken("verify", u.id, { email: u.email, ...(claim ? { claim } : {}) }, "3d");
  return deliver(u, "verify_email", String(Date.now()), "Confirm your email to open your Knotfy account", {
    preheader: "One tap and your account is ready.",
    heading: "One tap to open your account",
    blocks: [
      { type: "p", html: `Hi ${first(u.name)}, welcome to Knotfy. Tap the button below to confirm this is your email, and your account opens straight away.` },
      { type: "note", html: "Confirming keeps your account safe and makes sure receipts, password resets and your Monday money report reach you." },
    ],
    cta: { label: "Confirm my email", url: `${appUrl()}/api/auth/verify?t=${t}` },
    footnote: "This link works for 3 days. Didn't sign up for Knotfy? You can safely ignore this email.",
  });
}

/** Sent once the email is confirmed: a personal note from the founder, like the best SaaS welcomes. */
export async function sendWelcome(u: MailUser) {
  const f = founder();
  return deliver(u, "welcome", "once", `Welcome to Knotfy, ${u.name.split(" ")[0] || "there"}`, welcomeContent(u.name), { fromName: `${f.name} from Knotfy` });
}

export function welcomeContent(name: string): EmailContent {
  const f = founder();
  const u = { name };
  return {
    preheader: `A quick hello from ${f.name}, and what Knotfy does for your business.`,
    heading: "",
    blocks: [
      { type: "p", html: `Hi ${first(u.name)},` },
      { type: "p", html: `My name is ${esc(f.name)}, and I'm the founder of Knotfy. Thank you for signing up. I'm really glad you're here.` },
      { type: "p", html: "I started Knotfy for one simple reason. People who sell on WhatsApp post everywhere: Instagram, TikTok, their Status, flyers. Chats come in, money comes in, but nobody can tell which post actually brought the sale. So you keep guessing what to post next." },
      { type: "p", html: "Knotfy fixes that. Here's what you now have:" },
      { type: "list", items: [
        { title: "Your own link.", body: `<b>${esc(host()).replace(".", ".&#8203;")}/&#8203;yourname</b> opens your WhatsApp straight away, even from inside Instagram and TikTok.` },
        { title: "A link for every place you post.", body: "Every chat arrives with a small ref code, so you know if it came from your bio, your Status or an ad." },
        { title: "Your Knotfy AI assistant.", body: "It logs sales from a payment screenshot, writes posts and captions in your voice, and finds old customers worth messaging." },
        { title: "A Monday money report.", body: "Which channel made you money last week, and what to post more of." },
        { title: "Ban protection.", body: "If WhatsApp ever bans your number, one tap moves every link and printed QR code to your backup line." },
      ] },
      { type: "p", html: "Your <b>7-day free trial of Pro</b> starts right after you claim your link. Cancel any time before it ends and you pay nothing." },
      { type: "p", html: "Over the next few days I'll send you a few short emails with what works best for sellers getting their first tracked sale. And if you ever need anything, just reply to this email. It comes straight to me." },
    ],
    cta: { label: "Claim my link", url: `${appUrl()}/dashboard/links/new` },
    signoff: f,
  };
}

/* ── Onboarding series: three short tips from the founder (days 1, 3 and 5). Optional; respect unsubscribe. ── */
const TIPS = [
  {
    kind: "tip_1", day: 1, subject: "The one habit that shows which post made you money",
    preheader: "A different link in every place you post.",
    blocks: (name: string, slug: string) => [
      { type: "p" as const, html: `Hi ${name},` },
      { type: "p" as const, html: "The sellers who get the most out of Knotfy do one simple thing: they never share the same link everywhere." },
      { type: "steps" as const, items: [
        { title: "Instagram bio", body: `Put <b>${esc(host())}/${esc(slug)}/ig</b> in your bio.` },
        { title: "WhatsApp Status", body: `Post a product photo with <b>${esc(host())}/${esc(slug)}/status</b> in the caption.` },
        { title: "Add a preview photo", body: "So your link shows your product instead of plain text when it's shared." },
      ] },
      { type: "p" as const, html: "That's it. Every chat now tells you where it came from, and the money adds up by channel on your dashboard." },
    ],
    cta: { label: "Open my links", path: "/dashboard/links" },
  },
  {
    kind: "tip_2", day: 3, subject: "Let your assistant do the busywork",
    preheader: "Log a sale from a screenshot in five seconds.",
    blocks: (name: string) => [
      { type: "p" as const, html: `Hi ${name},` },
      { type: "p" as const, html: "Quick one today. Your Knotfy AI assistant is there to save you time, so here are three things to hand over:" },
      { type: "list" as const, items: [
        { title: "Logging sales.", body: "When a buyer pays, drop the bank alert or screenshot into <b>Log a sale</b>. It reads the amount, the buyer and the ref for you." },
        { title: "Writing posts.", body: "Tell it what you're selling and it writes the caption, with the right tracked link already inside." },
        { title: "Answering buyers.", body: "Paste a tricky message (“last price?”, “is it original?”) and get a friendly reply that closes." },
      ] },
    ],
    cta: { label: "Open my assistant", path: "/dashboard/studio" },
  },
  {
    kind: "tip_3", day: 5, subject: "If WhatsApp bans your number tomorrow",
    preheader: "Two minutes now saves every link you've shared.",
    blocks: (name: string, _slug: string, trial: boolean) => [
      { type: "p" as const, html: `Hi ${name},` },
      { type: "p" as const, html: "Bans happen to good sellers too, and when they do, every link in every bio and flyer points to a dead number." },
      { type: "p" as const, html: "Add a <b>backup number</b> on your link today. If anything ever happens, one tap moves every link, bio and printed QR code to the backup. Buyers never notice." },
      ...(trial ? [{ type: "note" as const, html: "Your free trial ends soon. Plans start at ₦3,000 a month, and one extra sale usually covers it." }] : []),
    ],
    cta: { label: "Add a backup number", path: "/dashboard/links" },
  },
];

async function runOnboardingTips(now: number) {
  const H = 36e5;
  let sent = 0;
  for (const tip of TIPS) {
    const users = await db.user.findMany({
      where: { emailTips: true, emailVerifiedAt: { lte: new Date(now - tip.day * 24 * H), gte: new Date(now - (tip.day + 3) * 24 * H) } },
      select: { id: true, email: true, name: true, emailTips: true, plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, links: { select: { slug: true }, take: 1 } }, take: 500,
    });
    for (const u of users) {
      if (tip.kind === "tip_1" && !u.links.length) continue; // they get the "claim your link" nudge instead
      const t = team();
      const r = await deliver(u, tip.kind, "once", tip.subject, {
        preheader: tip.preheader, heading: "",
        blocks: tip.blocks(first(u.name), u.links[0]?.slug ?? "yourname", access(u).state === "trial"),
        cta: { label: tip.cta.label, url: `${appUrl()}${tip.cta.path}` },
        signoff: t,
      }, { tips: true, fromName: t.name });
      if ("sent" in r && r.sent) sent++;
    }
  }
  return sent;
}

export async function sendPasswordReset(u: MailUser & { passwordHash: string | null }) {
  const t = await signToken("reset", u.id, { fp: pwFingerprint(u.passwordHash) }, "1h");
  return deliver(u, "password_reset", String(Date.now()), "Reset your Knotfy password", {
    preheader: "This link works for one hour.",
    heading: "Reset your password",
    blocks: [{ type: "p", html: `Hi ${first(u.name)}, someone (hopefully you) asked to reset your password. Tap below to choose a new one.` }],
    cta: { label: "Choose a new password", url: `${appUrl()}/reset?t=${t}` },
    footnote: "This link works once, for one hour. If you didn't ask for this, ignore this email. Your password won't change.",
  });
}

export async function sendPasswordChanged(u: MailUser) {
  return deliver(u, "password_changed", String(Date.now()), "Your Knotfy password was changed", {
    preheader: "If this was you, nothing else to do.",
    heading: "Your password was changed",
    blocks: [
      { type: "p", html: `Hi ${first(u.name)}, the password for <b>${esc(u.email)}</b> was just changed.` },
      { type: "note", html: "Wasn't you? Reset your password straight away using the link below, and reply to this email so we can help." },
    ],
    cta: { label: "Reset password", url: `${appUrl()}/forgot` },
  });
}

/* ── Product moments ── */

export async function sendLinkCreated(u: MailUser, link: { id: string; slug: string; title: string; channels: { key: string; name: string }[] }) {
  const base = `${host()}/${link.slug}`;
  return deliver(u, "link_created", link.id, `Your link is live: ${base}`, {
    preheader: "Use a different link in each place you post.",
    heading: "Your link is live 🎉",
    blocks: [
      { type: "p", html: `<b>${esc(link.title)}</b> now opens your WhatsApp from anywhere. The trick: don't share one link everywhere. Use these:` },
      { type: "rows", items: [{ label: "Anywhere", value: base, mono: true }, ...link.channels.filter((c) => c.key !== "page").map((c) => ({ label: c.name, value: `${base}/${c.key}`, mono: true }))] },
      { type: "note", html: "Add a product photo so your link shows a picture on WhatsApp instead of a plain address. It's on your link's page under <b>How your link looks when shared</b>." },
    ],
    cta: { label: "Add a photo and get QR codes", url: `${appUrl()}/dashboard/links/${link.id}#preview` },
  });
}

export async function sendFirstChat(u: MailUser, p: { channel: string; ref: string; linkTitle: string }) {
  return deliver(u, "first_chat", "once", "Your first buyer just tapped your link 🚀", {
    preheader: `From ${p.channel}. Ref ${p.ref}.`,
    heading: "Your first buyer just tapped your link",
    blocks: [
      { type: "big", label: `New chat from ${p.channel}`, value: p.ref },
      { type: "p", html: `Someone tapped your <b>${esc(p.linkTitle)}</b> link and was sent to your WhatsApp. Their message ends with <b>(ref ${esc(p.ref)})</b>, so you know where they came from.` },
      { type: "p", html: "When they pay, log the sale with their payment alert or a screenshot. That's how you'll see which post makes money." },
    ],
    cta: { label: "See it in your dashboard", url: `${appUrl()}/dashboard` },
  });
}

export async function sendFirstSale(u: MailUser & { currency: string }, p: { amount: number; channel: string }) {
  return deliver(u, "first_sale", "once", "You logged your first sale 💚", {
    preheader: `${fmtMoney(p.amount, u.currency)} from ${p.channel}.`,
    heading: "First sale logged",
    blocks: [
      { type: "big", label: `From ${p.channel}`, value: fmtMoney(p.amount, u.currency) },
      { type: "p", html: "Keep logging every sale for a week. Then your dashboard can tell you which post earns the most per chat, and where to post more." },
      { type: "note", html: "Tip: in <b>Log a sale</b>, drop a screenshot of the bank alert and tap <b>Read it</b>. It takes about five seconds." },
    ],
    cta: { label: "Open my dashboard", url: `${appUrl()}/dashboard` },
  });
}

export async function sendBanSwitch(u: MailUser, p: { on: boolean; phone: string; count: number }) {
  return deliver(u, "ban_switch", String(Date.now()), p.on ? "Your links now go to your backup number" : "Your links are back on your main number", {
    preheader: p.on ? "Every link and QR code was rerouted." : "Buyers are reaching your main number again.",
    heading: p.on ? "Switched to your backup number" : "Back on your main number",
    blocks: [
      { type: "p", html: p.on
        ? `All ${p.count} of your links and every QR code you've printed now open <b>${esc(p.phone)}</b>. Nothing needs re-posting.`
        : `Your links now open <b>${esc(p.phone)}</b> again.` },
      { type: "note", html: "Didn't do this? Sign in and switch it back, then change your password." },
    ],
    cta: { label: "Review my links", url: `${appUrl()}/dashboard/links` },
  });
}

export async function sendReceipt(u: MailUser, p: { reference: string; amount: number; interval: string; until: Date | null; recurring: boolean }) {
  return deliver(u, "receipt", p.reference, "Payment received: Knotfy", {
    preheader: `Thanks! Your Pro plan is active${p.until ? ` until ${p.until.toDateString()}` : ""}.`,
    heading: "Thanks for your payment",
    blocks: [
      { type: "big", label: "Paid", value: fmtMoney(p.amount, "NGN") },
      { type: "rows", items: [
        { label: "Plan", value: p.interval.charAt(0).toUpperCase() + p.interval.slice(1) },
        { label: "Active until", value: p.until ? p.until.toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" }) : "-" },
        { label: "Renews automatically", value: p.recurring ? "Yes" : "No" },
        { label: "Reference", value: p.reference, mono: true },
      ] },
    ],
    cta: { label: "View billing", url: `${appUrl()}/dashboard/billing` },
  });
}

/* ── Trial ── */

export async function sendTrialEnding(u: MailUser & { trialEndsAt: Date | null; autoRenew?: boolean; cardLast4?: string | null; tier?: string | null; planInterval?: string | null }, daysLeft: number) {
  const when = u.trialEndsAt ? u.trialEndsAt.toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" }) : "soon";
  const key = u.trialEndsAt?.toISOString().slice(0, 10) ?? "x";
  if (u.autoRenew && u.cardLast4) {
    const p = price(isTier(u.tier) ? u.tier : "pro", isInterval(u.planInterval) ? u.planInterval : "monthly");
    const name = tierName(u.tier);
    return deliver(u, "trial_ending", key, `Your free trial ends ${when}`, {
      preheader: `${p.label} for ${name} will be charged on ${when}. Cancel any time before then.`,
      heading: `Your trial ends ${when}`,
      blocks: [
        { type: "p", html: `Hi ${first(u.name)}, a quick heads-up: your free trial ends on <b>${when}</b>.` },
        { type: "rows", items: [{ label: "Plan", value: `${name} · ${p.per === "month" ? "monthly" : "yearly"}` }, { label: "Amount", value: p.label }, { label: "Card", value: `•••• ${u.cardLast4}`, mono: true }, { label: "Charged on", value: when }] },
        { type: "p", html: "Nothing to do if you want to keep going: your links stay on without a break. If you'd rather not continue, cancel in one click from your billing page before that date and you won't be charged." },
      ],
      cta: { label: "Manage billing", url: `${appUrl()}/dashboard/billing` },
      footnote: "You can turn off auto-renew at any time from Plan & billing.",
    });
  }
  // Written around what their page has already done for them (their chats, their Google search), not our features.
  const link = await db.link.findFirst({ where: { userId: u.id }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, slug: true, city: true } });
  const chats = link ? await db.handoff.count({ where: { link: { userId: u.id }, isBot: false } }).catch(() => 0) : 0;
  const google = link ? await (await import("../google-fast")).onGoogle(u as never, link.id).catch(() => false) : false;
  const biz = esc(link?.title ?? "your business");
  const q = link ? [link.title, link.city.split(",")[0]?.trim()].filter(Boolean).join(" ") : "";
  const day = u.trialEndsAt ? u.trialEndsAt.toLocaleDateString("en", { weekday: "long" }) : "soon";
  const subject = chats > 0 ? `${chats} ${chats === 1 ? "buyer" : "buyers"} chatted ${link?.title ?? "you"} from your page. Keep them coming` : `Your free trial ends ${when}`;
  const r = await deliver(u, "trial_ending", key, subject, {
    preheader: chats > 0 ? `Your trial ends ${day}. Keep your page live from ${price("starter", "monthly").label} a month.` : `Keep your page live from ${price("starter", "monthly").label} a month.`,
    heading: chats > 0 ? `${chats} ${chats === 1 ? "buyer has" : "buyers have"} chatted you from your page` : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left in your trial`,
    blocks: [
      { type: "p", html: chats > 0
        ? `Hi ${first(u.name)}, since your trial started, <b>${chats} ${chats === 1 ? "person" : "people"}</b> tapped your Knotfy link, saw ${biz}'s products and opened a WhatsApp chat with you.`
        : `Hi ${first(u.name)}, your page is live at <b>${esc(host())}/${esc(link?.slug ?? "")}</b>. The sellers who get chats put this link in their Instagram and TikTok bio and in their WhatsApp Status, so every post sends buyers to it.` },
      ...(google && q ? [
        { type: "big" as const, label: "Buyers can find you on Google", value: q },
        { type: "p" as const, html: "Search that on Google and you'll see your own page. It stays there while you're on a plan." },
      ] : []),
      { type: "p", html: `Your trial ends on <b>${when}</b>. Choose a plan and nothing changes: same link, same page, the chats keep coming. Without one, after 3 grace days your link pauses and buyers see a paused page instead of your WhatsApp${google ? ", and your page comes off Google" : ""}.` },
      { type: "rows", items: [{ label: "Starter", value: `${price("starter", "monthly").label}/month` }, { label: "Pro", value: `${price("pro", "monthly").label}/month` }, { label: "Business", value: `${price("business", "monthly").label}/month` }] },
    ],
    cta: { label: "Keep my page live", url: `${appUrl()}/dashboard/billing` },
  });
  // The same news in their dashboard, once, for sellers who live in the app more than their inbox.
  const title = `Your trial ends ${day}`;
  if (!(await db.userNotice.findFirst({ where: { userId: u.id, title, createdAt: { gt: new Date(Date.now() - 4 * 864e5) } } }).catch(() => null))) {
    await db.userNotice.create({ data: { userId: u.id, title, body: `${chats > 0 ? `${chats} ${chats === 1 ? "buyer has" : "buyers have"} chatted you from your page so far. ` : ""}${google && q ? `Buyers can find you on Google by searching \u201c${q}\u201d. ` : ""}Choose a plan to keep your page live${google ? " and on Google" : ""}.`, ctaLabel: "Keep my page live", ctaHref: "/dashboard/billing" } }).catch(() => null);
  }
  return r;
}

export async function sendLinksPaused(u: MailUser & { trialEndsAt: Date | null }) {
  return deliver(u, "links_paused", u.trialEndsAt?.toISOString().slice(0, 10) ?? "x", "Your links are paused", {
    preheader: "Buyers now see a paused page. Renew to switch them back on.",
    heading: "Your links are paused",
    blocks: [
      { type: "p", html: "Your trial has ended, so buyers who tap your links or scan your QR codes now see a paused page instead of your WhatsApp." },
      { type: "p", html: "<b>Nothing was deleted.</b> Your link names stay reserved for 90 days. Choose a plan and everything works again instantly." },
    ],
    cta: { label: "Switch my links back on", url: `${appUrl()}/dashboard/billing` },
  });
}

/* ── Lifecycle nudges (optional; respect unsubscribe). Run daily by /api/cron/lifecycle ── */

export async function runLifecycle() {
  const now = Date.now(), H = 36e5;
  const out = { welcome: 0, noLink: 0, noChats: 0, noSales: 0, tips: 0 };
  // Catch-up: anyone confirmed in the last 7 days whose welcome email never went out (e.g. the provider refused it).
  const missed = await db.user.findMany({ where: { emailVerifiedAt: { gte: new Date(now - 7 * 24 * H) }, emailLogs: { none: { kind: "welcome" } } }, select: { id: true, email: true, name: true, emailTips: true }, take: 200 });
  for (const u of missed) if ((await sendWelcome(u).catch(() => null))?.sent) out.welcome++;
  out.tips = await runOnboardingTips(now);
  const sel = { id: true, email: true, name: true, emailTips: true } as const;

  const noLink = await db.user.findMany({ where: { emailTips: true, emailVerifiedAt: { not: null }, createdAt: { lte: new Date(now - 24 * H), gte: new Date(now - 7 * 24 * H) }, links: { none: {} } }, select: sel, take: 500 });
  for (const u of noLink) {
    const r = await deliver(u, "nudge_no_link", "once", "Your WhatsApp link is one minute away", {
      preheader: "Claim it before someone else takes your name.",
      heading: "Claim your link",
      blocks: [{ type: "p", html: `Hi ${first(u.name)}, you signed up but haven't claimed your link yet. It takes a minute, and your business name might still be free: <b>${esc(host())}/yourname</b>.` }],
      cta: { label: "Claim my link", url: `${appUrl()}/dashboard/links/new` },
    }, { tips: true });
    if ("sent" in r && r.sent) out.noLink++;
  }

  const noChats = await db.user.findMany({
    where: { emailTips: true, links: { some: { createdAt: { lte: new Date(now - 3 * 24 * H), gte: new Date(now - 14 * 24 * H) } }, every: { handoffs: { none: { isBot: false } } } } },
    select: { ...sel, links: { select: { slug: true, id: true }, take: 1 } }, take: 500,
  });
  for (const u of noChats) {
    const l = u.links[0];
    const r = await deliver(u, "nudge_no_chats", "once", "Where to put your link so buyers tap it", {
      preheader: "Three places that work for most sellers.",
      heading: "Let's get your first chat",
      blocks: [
        { type: "p", html: `Hi ${first(u.name)}, nobody has tapped your link yet. That's normal: it just needs to be where buyers already look.` },
        { type: "steps", items: [
          { title: "WhatsApp Status", body: `Post a product photo with <b>${esc(host())}/${esc(l?.slug ?? "you")}/status</b> in the caption.` },
          { title: "Instagram bio", body: `Replace your bare number with <b>${esc(host())}/${esc(l?.slug ?? "you")}/ig</b>.` },
          { title: "Add a preview photo", body: "So the link shows a picture instead of plain text when shared." },
        ] },
      ],
      cta: { label: "Open my link", url: `${appUrl()}/dashboard/links/${l?.id ?? ""}` },
    }, { tips: true });
    if ("sent" in r && r.sent) out.noChats++;
  }

  const busy = await db.handoff.groupBy({ by: ["linkId"], where: { isBot: false, occurredAt: { gte: new Date(now - 7 * 24 * H) } }, _count: true, having: { linkId: { _count: { gte: 20 } } } });
  if (busy.length) {
    const users = await db.user.findMany({ where: { emailTips: true, links: { some: { id: { in: busy.map((b) => b.linkId) }, sales: { none: {} } } } }, select: sel, take: 500 });
    for (const u of users) {
      const r = await deliver(u, "nudge_no_sales", "once", "You're getting chats. Which ones are paying?", {
        preheader: "Log sales in five seconds with a screenshot.",
        heading: "You're getting chats 👀",
        blocks: [
          { type: "p", html: `Hi ${first(u.name)}, your links sent 20+ buyers to your WhatsApp this week, but no sales are logged yet, so we can't show you which post is making money.` },
          { type: "p", html: "Next time someone pays, tap <b>Log a sale</b> and drop the bank alert screenshot. AI reads the amount, the buyer and the ref for you." },
        ],
        cta: { label: "Log a sale", url: `${appUrl()}/dashboard/sales` },
      }, { tips: true });
      if ("sent" in r && r.sent) out.noSales++;
    }
  }
  return out;
}

/* ── Plan given by the Knotfy team ── */

export async function sendPlanGranted(u: MailUser, p: { tier: string; length: string; until: string }) {
  const plan = p.tier === "business" ? "Business" : "Pro";
  return deliver(u, "plan_granted", String(Date.now()), `You can try ${plan} now 🎉`, {
    preheader: `A gift from the Knotfy team: ${plan} for ${p.length}.`,
    heading: `Enjoy ${plan}, on us`,
    blocks: [
      { type: "p", html: `Hi ${first(u.name)}, the Knotfy team has given you <b>${plan}</b>, free, for ${esc(p.length)}. Afterwards your account simply goes back to how it was; nothing to cancel and no charge.` },
      { type: "rows", items: [
        { label: "Plan", value: plan },
        { label: "Until", value: p.until },
        { label: "Cost to you", value: "Free" },
      ] },
      { type: "p", html: plan === "Business"
        ? "Try everything in Pro plus up to 25 links, more AI actions and poster credits, your own page design without Knotfy branding, and a lower Boost fee."
        : "Try the AI redesign for posters, page design with 11 themes, Explore listing, the Monday money report and more AI actions and poster credits." },
    ],
    cta: { label: "Open my dashboard", url: `${appUrl()}/dashboard` },
  });
}

/** The given plan has ended: a friendly note, and the way to keep it. */
export async function sendGiftEnded(u: MailUser, p: { tier: string }) {
  const plan = p.tier === "business" ? "Business" : "Pro";
  return deliver(u, "gift_ended", String(Date.now()), `Your ${plan} preview has ended`, {
    preheader: `Your account is back to how it was. Keep ${plan} any time.`,
    heading: `Your ${plan} preview has ended`,
    blocks: [
      { type: "p", html: `Hi ${first(u.name)}, we hope you enjoyed ${plan}. Your account is back to how it was before, and nothing was charged.` },
      { type: "p", html: `Liked it? You can keep ${plan} any time from your billing page.` },
    ],
    cta: { label: `Keep ${plan}`, url: `${appUrl()}/dashboard/billing` },
  });
}
