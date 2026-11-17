import "server-only";
import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

/** Short-lived signed tokens for email links (verify, reset password, unsubscribe). */
type Purpose = "verify" | "reset" | "unsub" | "pending";
const key = () => new TextEncoder().encode(`${process.env.AUTH_SECRET ?? "dev-insecure-secret"}:email`);

/** A fingerprint of the current password hash, so a reset link stops working once it's used. */
export const pwFingerprint = (hash: string | null) => createHash("sha256").update(hash ?? "none").digest("hex").slice(0, 16);

export async function signToken(purpose: Purpose, sub: string, extra: Record<string, string> = {}, ttl = "3d") {
  return new SignJWT({ ...extra, p: purpose }).setProtectedHeader({ alg: "HS256" }).setSubject(sub).setIssuedAt().setExpirationTime(ttl).sign(key());
}

export async function readToken(purpose: Purpose, token: string) {
  try {
    const { payload } = await jwtVerify(token, key());
    if (payload.p !== purpose || typeof payload.sub !== "string") return null;
    return payload as typeof payload & { sub: string; [k: string]: unknown };
  } catch {
    return null;
  }
}
