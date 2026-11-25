import { NextResponse, type NextRequest } from "next/server";
import { REF_COOKIE } from "@/lib/referrals";

export const dynamic = "force-dynamic";

/** knotfy.com/r/<code>: remember who sent them (60 days, first referrer wins), then open sign-up. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
  const res = NextResponse.redirect(new URL("/signup?src=referral", req.url), { status: 302 });
  if (code && !req.cookies.get(REF_COOKIE)) res.cookies.set(REF_COOKIE, code, { maxAge: 60 * 864e2, sameSite: "lax", httpOnly: true, path: "/" });
  return res;
}
