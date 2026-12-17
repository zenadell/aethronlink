import { NextResponse, type NextRequest } from "next/server";

/**
 * First-touch attribution: the first time someone lands on a marketing page we remember
 * where they came from (?src= / utm, the in-app browser, or the referring site) for 60 days.
 * Read once at signup. No personal data, no tracking across sites.
 */
export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  syncSignedInHint(req, res);
  // Seller pages: a one-day id, so one person tapping the chat button twice is counted once (lib/taps.ts).
  if (req.nextUrl.pathname.startsWith("/p/") && !req.cookies.get("kn_vid")) res.cookies.set("kn_vid", crypto.randomUUID(), { maxAge: 864e2, sameSite: "lax", httpOnly: true, path: "/" });
  if (req.cookies.get("al_ft")) return res;
  const sp = req.nextUrl.searchParams;
  const ua = req.headers.get("user-agent") ?? "";
  if (/bot|crawler|spider|preview|facebookexternalhit|WhatsApp\//i.test(ua)) return res;
  const inApp = /Instagram/i.test(ua) ? "instagram" : /musical_ly|TikTok|BytedanceWebview/i.test(ua) ? "tiktok" : /FBAN|FBAV|FB_IAB/i.test(ua) ? "facebook" : /Twitter/i.test(ua) ? "x" : "";
  let ref = "";
  try { const r = req.headers.get("referer"); if (r) { const h = new URL(r).hostname.replace(/^www\./, ""); if (h !== req.nextUrl.hostname) ref = h; } } catch {}
  const data = {
    s: (sp.get("src") ?? sp.get("utm_source") ?? sp.get("ref") ?? "").slice(0, 40),
    c: (sp.get("utm_campaign") ?? "").slice(0, 60),
    a: inApp, r: ref.slice(0, 80), p: req.nextUrl.pathname.slice(0, 80),
  };
  res.cookies.set("al_ft", Buffer.from(JSON.stringify(data)).toString("base64url"), { maxAge: 60 * 864e2, sameSite: "lax", httpOnly: true, path: "/" });
  return res;
}

/**
 * Public pages are static, so they can't read the httpOnly session. The header reads a plain
 * "al_in" hint instead; keep it matching the real session (covers people signed in before it existed).
 */
function syncSignedInHint(req: NextRequest, res: NextResponse) {
  const session = req.cookies.has("al_session"), hint = req.cookies.has("al_in");
  if (session && !hint) res.cookies.set("al_in", "1", { maxAge: 30 * 864e2, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/" });
  else if (!session && hint) res.cookies.delete("al_in");
}

export const config = { matcher: ["/", "/signup", "/login", "/explore/:path*", "/p/:path*", "/dashboard/:path*"] };
