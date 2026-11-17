import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const COOKIE = "al_session";
const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET ?? "dev-insecure-secret");

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function requireUser() {
  const id = await getUserId();
  if (!id) redirect("/login");
  const user = await db.user.findUnique({ where: { id } });
  if (!user) redirect("/login");
  const viewing = !!(await cookies()).get("al_admin");
  if (user.suspendedAt && !viewing) redirect("/login?error=suspended");
  // The account opens only after the email is confirmed (admins viewing as a user skip this).
  if (!user.emailVerifiedAt && !viewing) redirect("/verify");
  return user;
}

/* ── Waiting for email confirmation: a short-lived cookie that remembers who just signed up or in. ── */
const PENDING = "al_pending";
const pendingKey = () => new TextEncoder().encode(`${process.env.AUTH_SECRET ?? "dev-insecure-secret"}:pending`);

export async function setPending(userId: string) {
  const token = await new SignJWT({ sub: userId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("2d").sign(pendingKey());
  (await cookies()).set(PENDING, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 48 });
}

export async function clearPending() {
  (await cookies()).delete(PENDING);
}

/** Who is waiting on the "check your email" screen: the pending cookie, or a signed-in but unconfirmed user. */
export async function pendingUser() {
  const jar = await cookies();
  let id: string | null = null;
  const t = jar.get(PENDING)?.value;
  if (t) {
    try { const { payload } = await jwtVerify(t, pendingKey()); id = typeof payload.sub === "string" ? payload.sub : null; } catch {}
  }
  id ??= await getUserId();
  return id ? db.user.findUnique({ where: { id } }) : null;
}

/** Admin "view as user": keep the admin's own session aside and sign in as the target. */
export async function startImpersonation(targetId: string) {
  const jar = await cookies();
  const mine = jar.get(COOKIE)?.value;
  if (!mine) return;
  jar.set("al_admin", mine, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 2 });
  await createSession(targetId);
}

export async function stopImpersonation() {
  const jar = await cookies();
  const mine = jar.get("al_admin")?.value;
  if (!mine) return false;
  jar.set(COOKIE, mine, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  jar.delete("al_admin");
  return true;
}
