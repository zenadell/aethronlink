import { NextResponse, type NextRequest } from "next/server";
import { cleanCode } from "@/lib/campaigns";

/** "Claim my spot": remember the campaign for 30 days, then sign up. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = cleanCode((await params).code);
  const res = NextResponse.redirect(new URL("/signup?src=campaign", req.url));
  if (code) res.cookies.set("kn_camp", code, { maxAge: 30 * 864e2, sameSite: "lax", httpOnly: true, path: "/" });
  return res;
}
