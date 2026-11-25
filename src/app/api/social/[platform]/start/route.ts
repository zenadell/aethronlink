import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { authUrl, isSocial } from "@/lib/social";

export const dynamic = "force-dynamic";

/** "Connect": sends the founder to the platform's own sign-in page. */
export async function GET(_req: Request, { params }: { params: Promise<{ platform: string }> }) {
  await requireAdmin();
  const p = (await params).platform;
  const back = (q: string) => NextResponse.redirect(new URL(`/admin/marketing?${q}#accounts`, process.env.NEXT_PUBLIC_APP_URL || _req.url));
  if (!isSocial(p)) return back("social=unknown");
  const row = await db.socialConnection.findUnique({ where: { platform: p }, select: { clientId: true, clientSecret: true } });
  if (!row?.clientId || !row.clientSecret) return back(`social=${p}&err=${encodeURIComponent("Save the app keys first.")}`);
  const { url, state, verifier } = authUrl(p, row.clientId);
  const res = NextResponse.redirect(url);
  res.cookies.set(`kn_social_${p}`, JSON.stringify({ state, verifier }), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/api/social" });
  return res;
}
