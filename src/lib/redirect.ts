import { NextResponse, after, type NextRequest } from "next/server";
import { sendFirstChat } from "./mail/messages";
import { db } from "./db";
import { parseUA } from "./ua";
import { stampMessage } from "./ref";
import { countTap, keepVisitor } from "./taps";
import { waIntent, waScheme, waWeb } from "./whatsapp";
import { access } from "./plans";
import { iconUrl, previewAssets } from "./preview";
import { RESERVED } from "./slug";
import { JOIN_PREFIX, ctaPage, effectiveDesign, ownPage } from "./page-design";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const NO_STORE = { "Cache-Control": "no-store, max-age=0", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };

function shell(title: string, body: string, head = "") {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>${head}
<style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#f6f5f1;color:#0b110e;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:20px}
.c{width:100%;max-width:380px;background:#fff;border:1px solid #e4e2da;border-radius:22px;padding:28px 24px;text-align:center;box-shadow:0 12px 40px -18px rgba(11,17,14,.25)}
.av{width:56px;height:56px;border-radius:16px;background:#0b110e;color:#d4f25a;display:grid;place-items:center;margin:0 auto 14px;font-weight:700;font-size:22px}
h1{font-size:20px;margin:0 0 4px;letter-spacing:-.02em}p{margin:0;color:#6a746e}
.b{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:20px;height:50px;border-radius:999px;background:#0b110e;color:#fff;text-decoration:none;font-weight:600}
.s{display:block;margin-top:12px;color:#2e3833;font-size:13px}
.h{margin-top:18px;padding:10px 12px;border-radius:12px;background:#efeee8;font-size:12.5px;color:#2e3833;display:none}
.f{margin-top:18px;font-size:11.5px;color:#9aa19c}.f a{color:inherit}
</style></head><body>${body}</body></html>`;
}

function notFound(slug: string) {
  // Site sections (/dashboard/…, /admin/…) are never seller links: a missing page there is just "page not found".
  if (RESERVED.has(slug.toLowerCase())) return new NextResponse(
    shell("Page not found · Knotfy", `<div class="c"><div class="av">?</div><h1>Page not found</h1><p>This page may have moved, or the address has a typo.</p><a class="b" href="/dashboard">Go to my dashboard</a><div class="f"><a href="/">Knotfy home</a></div></div>`),
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE } },
  );
  return new NextResponse(
    shell("Link not found", `<div class="c"><div class="av">?</div><h1>This link isn't active</h1><p><b>/${esc(slug)}</b> is paused or doesn't exist yet.</p><a class="b" href="/">Create your own WhatsApp link</a><div class="f">Knotfy</div></div>`),
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE } },
  );
}

type PreviewLink = { id: string; slug: string; title: string; bio: string; previewTitle: string; previewText: string; previewAt: Date | null; updatedAt: Date };

/** Open Graph card for link-preview crawlers. Image is the seller's photo, or a generated branded card. */
async function previewCard(req: NextRequest, link: PreviewLink) {
  const origin = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  const title = link.previewTitle || link.title;
  const desc = link.previewText || link.bio || `Tap to chat with ${link.title} on WhatsApp`;
  const assets = await previewAssets(link.id);
  const img = `${origin}/api/preview/${link.id}?v=${assets.v}`;
  const icon = iconUrl(origin, assets);
  const url = `${origin}${req.nextUrl.pathname}`;
  const head = [
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${esc(link.title)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    `<meta property="og:image:secure_url" content="${esc(img)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(title)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:image" content="${esc(img)}">`,
    `<meta name="description" content="${esc(desc)}">`,
    `<meta name="robots" content="noindex">`,
    // The small square icon chat apps show beside the preview: the seller's logo or photo, not Knotfy's.
    ...(icon ? [`<link rel="icon" href="${esc(icon)}">`, `<link rel="apple-touch-icon" href="${esc(icon)}">`] : []),
  ].join("");
  // If a person ever gets this card (an app that looks like a bot), send them on at once and give them real
  // buttons. ?h=1 tells the link handler "a human is here" so it skips the bot check.
  const sep = req.nextUrl.search ? "&" : "?";
  const human = `${req.nextUrl.pathname}${req.nextUrl.search}${sep}h=1`;
  const body = `<div class="c"><h1>${esc(link.title)}</h1><p>${esc(desc)}</p>`
    + `<a class="b" href="${esc(human)}">Open ${esc(link.title)}</a>`
    + `<div class="f"><a href="/p/${esc(link.slug)}">View profile</a></div></div>`
    + `<script>location.replace(${JSON.stringify(human)})</script>`;
  // Never cached for others: a crawler's card must not be served to the next person who taps the link.
  return new NextResponse(shell(title, body, head), {
    headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE, "X-Robots-Tag": "noindex" },
  });
}

/** The owner's plan ended (after the grace days). The name stays reserved, so renewing brings it back as-is. */
function paused(title: string) {
  return new NextResponse(
    shell(`${title} · link paused`, `<div class="c"><div class="av">⏸</div><h1>This link is paused</h1><p><b>${esc(title)}</b> isn't taking chats through this link right now. Please check back soon.</p><div class="f">Is this your business? <a href="/login">Sign in to switch it back on</a>. · <a href="/?src=paused">Get your own link</a></div></div>`, `<meta name="robots" content="noindex">`),
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE } },
  );
}

export async function handleRedirect(req: NextRequest, slug: string, channelKey?: string) {
  const link = await db.link.findUnique({
    where: { slug: slug.toLowerCase() },
    include: {
      user: { select: { plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true } },
      ...(channelKey ? { channels: { where: { key: channelKey.toLowerCase() } } } : {}),
    },
  });
  if (!link) {
    // A name reserved on the waiting list: say so, instead of "not found".
    const { reservedBy } = await import("./launch");
    if (await reservedBy(slug.toLowerCase())) return new NextResponse(
      shell(`knotfy.com/${slug} · Reserved`, `<div class="c"><div class="av">✓</div><h1>This name is reserved</h1><p><b>knotfy.com/${esc(slug.toLowerCase())}</b> has been claimed on the Knotfy waiting list. It goes live on launch day.</p><a class="b" href="/">Reserve your own name</a><div class="f">Knotfy</div></div>`),
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE } },
    );
  }
  if (!link || link.status !== "active") return notFound(slug);
  if (!access(link.user).linksLive) return paused(link.title);

  const channel = channelKey ? (link as unknown as { channels: { id: string; prefix: string; landing: string }[] }).channels?.[0] : undefined;
  if (channelKey && !channel) {
    // Unknown channel: still deliver the buyer, never strand them.
    return handleRedirect(req, slug);
  }

  const ua = parseUA(req.headers.get("user-agent") ?? "");
  const phone = link.useBackup && link.backupPhone ? link.backupPhone : link.primaryPhone;

  // Link-preview crawlers (WhatsApp, Facebook, Slack...) get a rich preview card and are not counted.
  if (ua.isBot && req.nextUrl.searchParams.get("h") !== "1") return await previewCard(req, link);

  // "Page first": show the profile page, whose chat button comes back here with ?direct=1 (same channel, same ref prefix).
  const landing = channel ? channel.landing : link.landing;
  if (landing === "page" && req.nextUrl.searchParams.get("direct") !== "1") {
    const to = new URL(`/p/${link.slug}`, req.nextUrl.origin);
    if (channelKey) to.searchParams.set("via", channelKey.toLowerCase());
    return NextResponse.redirect(to, { status: 302, headers: NO_STORE });
  }

  const { ref, vid, fresh } = await countTap(req, { linkId: link.id, channelId: channel?.id, prefix: channel?.prefix ?? "D" });

  // After the buyer is on their way: the seller's "first buyer" email, once ever.
  if (fresh) after(async () => {
    const sent = await db.emailLog.findUnique({ where: { userId_kind_key: { userId: link.userId, kind: "first_chat", key: "once" } }, select: { id: true } });
    if (sent) return;
    const owner = await db.user.findUnique({ where: { id: link.userId } });
    const chName = channel ? (await db.channel.findUnique({ where: { id: channel.id }, select: { name: true } }))?.name : null;
    if (owner) await sendFirstChat(owner, { channel: chName ?? "your link", ref, linkTitle: link.title }).catch(() => {});
  });

  const chLabel = (channel as { name?: string } | undefined)?.name;
  const source = chLabel ? (chLabel === "Trust page" ? "Knotfy page" : chLabel) : "direct link";
  const base = link.stampRef ? stampMessage(link.message, ref, source) : link.message;
  // From a photo on the seller's page: the buyer's message names the product they tapped.
  const item = (req.nextUrl.searchParams.get("item") ?? "").replace(/[\r\n<>]/g, " ").trim().slice(0, 80);
  const text = item ? `${base}\n\nI'm asking about: ${item}` : base;
  const web = waWeb(phone, text);

  // Normal browsers and desktop: a plain temporary redirect works and is fastest.
  if (!ua.inApp || ua.os === "other") {
    return keepVisitor(NextResponse.redirect(web, { status: 302, headers: NO_STORE }), vid);
  }

  // In-app browsers (Instagram, TikTok, Facebook…) often refuse to hand wa.me to the app.
  // Jump straight to the native app, with a visible fallback.
  const native = ua.os === "android" ? waIntent(phone, text) : waScheme(phone, text);
  const initial = esc(link.title.trim().charAt(0).toUpperCase() || "W");
  const body = `<div class="c"><div class="av">${initial}</div><h1>${esc(link.title)}</h1><p>Opening WhatsApp…</p>
<a class="b" id="go" href="${esc(native)}">Continue to WhatsApp</a>
<a class="s" href="${esc(web)}">Having trouble? Use the web link</a>
<div class="h" id="h">${ua.os === "ios" ? "Still here? Tap <b>•••</b> at the top and choose <b>Open in browser</b>." : "Still here? Tap <b>⋮</b> and choose <b>Open in browser</b>."}</div>
<div class="f">Powered by <a href="/">Knotfy</a></div></div>
<script>location.href=${JSON.stringify(native)};setTimeout(function(){document.getElementById('h').style.display='block'},1600)</script>`;
  return keepVisitor(new NextResponse(shell(link.title, body), { headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE } }), vid);
}

/**
 * Knotfy's own pages: the main button (and the announcement's button) can open a web page instead of WhatsApp. They
 * pass through here so the tap is counted like a chat. Null when this page's button isn't set that way.
 */
export async function handleJoin(req: NextRequest, slug: string) {
  const link = await db.link.findUnique({
    where: { slug: slug.toLowerCase() },
    select: { id: true, slug: true, status: true, design: true, user: { select: { role: true, plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, liquidGrant: true } } },
  });
  if (!link || link.status !== "active" || link.user.role !== "admin" || !access(link.user).linksLive) return null;
  const d = effectiveDesign(link.design, link.user);
  const to = req.nextUrl.searchParams.get("b") === "offer" ? d.announceLink && ownPage(d.announceLink, link.slug) : ctaPage(d, link.slug);
  if (!to) return null;
  const via = (req.nextUrl.searchParams.get("via") ?? "page").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
  const channel = await db.channel.findFirst({ where: { linkId: link.id, key: via }, select: { id: true } });
  const { vid } = await countTap(req, { linkId: link.id, channelId: channel?.id, prefix: JOIN_PREFIX });
  return keepVisitor(NextResponse.redirect(new URL(to, req.nextUrl.origin), { status: 302, headers: NO_STORE }), vid);
}
