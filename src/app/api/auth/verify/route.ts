import { NextResponse, type NextRequest } from "next/server";
import { after } from "next/server";
import { db } from "@/lib/db";
import { readToken } from "@/lib/tokens";
import { clearPending, createSession } from "@/lib/auth";
import { sendWelcome } from "@/lib/mail/messages";

/** The link in the confirmation email: confirms the address, signs them in and opens onboarding. */
export async function GET(req: NextRequest) {
  const t = await readToken("verify", req.nextUrl.searchParams.get("t") ?? "");
  if (!t) return NextResponse.redirect(new URL("/verify?expired=1", req.url));
  const user = await db.user.findUnique({ where: { id: t.sub } });
  if (!user || user.email !== t.email) return NextResponse.redirect(new URL("/verify?expired=1", req.url));
  if (user.suspendedAt) return NextResponse.redirect(new URL("/login?error=suspended", req.url));
  const first = !user.emailVerifiedAt;
  if (first) await db.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
  await createSession(user.id);
  await clearPending();
  if (first) after(() => sendWelcome(user).catch(() => {}));
  const claim = typeof t.claim === "string" ? t.claim.replace(/[^a-z0-9-]/g, "").slice(0, 32) : "";
  const hasLink = (await db.link.count({ where: { userId: user.id } })) > 0;
  const to = hasLink ? "/dashboard?verified=1" : `/dashboard/links/new?welcome=1${claim ? `&slug=${claim}` : ""}`;
  return NextResponse.redirect(new URL(to, req.url));
}
