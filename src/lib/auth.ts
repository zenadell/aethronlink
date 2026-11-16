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
  if (user.suspendedAt && !(await cookies()).get("al_admin")) redirect("/login?error=suspended");
  return user;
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
