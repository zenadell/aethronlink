import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { finishGoogle } from "@/lib/google";
import { sendWelcome, sendVerifyEmail } from "@/lib/mail/messages";
import { signupAttribution } from "@/lib/attribution";
import { referrerFromCookie } from "@/lib/referrals";

const key = () => new TextEncoder().encode(`${process.env.AUTH_SECRET ?? "dev-insecure-secret"}:oauth`);
const fail = (req: NextRequest, why: string) => NextResponse.redirect(new URL(`/login?error=${why}`, req.url));

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return fail(req, "google_cancelled");
  const raw = req.cookies.get("al_oauth")?.value;
  if (!raw) return fail(req, "google_expired");
  let saved: { state: string; verifier: string; claim: string };
  try {
    saved = (await jwtVerify(raw, key())).payload as typeof saved;
  } catch {
    return fail(req, "google_expired");
  }
  if (!sp.get("code") || sp.get("state") !== saved.state) return fail(req, "google_state");

  let g;
  try {
    g = await finishGoogle(sp.get("code")!, saved.verifier);
  } catch (e) {
    console.warn("[auth] google", e);
    return fail(req, "google_failed");
  }

  // 1) returning Google user, 2) existing email account (only if Google verified the email), 3) new account
  let user = await db.user.findUnique({ where: { googleId: g.sub } });
  let isNew = false;
  if (!user) {
    const byEmail = await db.user.findUnique({ where: { email: g.email } });
    if (byEmail) {
      if (!g.emailVerified) return fail(req, "google_unverified");
      user = await db.user.update({ where: { id: byEmail.id }, data: { googleId: g.sub, avatarUrl: byEmail.avatarUrl ?? g.picture, emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date() } });
    } else {
      const { launchNow, canEnterEarly } = await import("@/lib/launch");
      if ((await launchNow()).soon && !(await canEnterEarly({ email: g.email }))) return fail(req, "not_open");
      user = await db.user.create({ data: { name: g.name, email: g.email, googleId: g.sub, avatarUrl: g.picture, emailVerifiedAt: g.emailVerified ? new Date() : null, ...(await signupAttribution()), ...(await referrerFromCookie(g.email)) } });
      isNew = true;
    }
  }

  if (user.suspendedAt) return fail(req, "suspended");
  await createSession(user.id);
  if (isNew) await (user.emailVerifiedAt ? sendWelcome(user) : sendVerifyEmail(user, saved.claim ?? "")).catch(() => {});
  const to = isNew ? `/dashboard/links/new?welcome=1${saved.claim ? `&slug=${saved.claim}` : ""}` : "/dashboard";
  const res = NextResponse.redirect(new URL(to, req.url));
  res.cookies.delete({ name: "al_oauth", path: "/api/auth/google" });
  return res;
}
