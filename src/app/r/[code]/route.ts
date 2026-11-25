import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { REF_COOKIE } from "@/lib/referrals";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * knotfy.com/r/<code>: remember who sent them (60 days, first referrer wins), then open sign-up.
 * The page carries the seller's invite poster as its link preview, so WhatsApp, X, Facebook,
 * Telegram and iMessage show the poster wherever the link is pasted. People are sent on at once.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
  const app = (process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin).replace(/\/$/, "");
  const to = `${app}/signup?src=referral`;
  const u = code ? await db.user.findFirst({ where: { refCode: code }, select: { name: true } }).catch(() => null) : null;
  let res: NextResponse;
  if (!u) {
    res = NextResponse.redirect(to, { status: 302 });
  } else {
    const first = u.name.trim().split(/\s+/)[0] || "A friend";
    const title = `${first} invited you to Knotfy`;
    const desc = "One link for your whole business: your profile, products, all your socials and WhatsApp orders. Try Pro free for 7 days.";
    const img = `${app}/api/refer/poster/${code}?og=1`;
    const url = `${app}/r/${code}`;
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="noindex">
<meta property="og:type" content="website"><meta property="og:site_name" content="Knotfy"><meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<meta http-equiv="refresh" content="0;url=${esc(to)}"><script>location.replace(${JSON.stringify(to)})</script>
</head><body style="font-family:system-ui;background:#06140c;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0"><a href="${esc(to)}" style="color:#00c46a">Continue to Knotfy</a></body></html>`;
    res = new NextResponse(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
  if (code && !req.cookies.get(REF_COOKIE)) res.cookies.set(REF_COOKIE, code, { maxAge: 60 * 864e2, sameSite: "lax", httpOnly: true, path: "/" });
  return res;
}
