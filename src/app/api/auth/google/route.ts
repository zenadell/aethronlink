import { NextResponse, type NextRequest } from "next/server";
import { SignJWT } from "jose";
import { googleEnabled, startGoogle } from "@/lib/google";

const key = () => new TextEncoder().encode(`${process.env.AUTH_SECRET ?? "dev-insecure-secret"}:oauth`);

export async function GET(req: NextRequest) {
  if (!googleEnabled()) return NextResponse.redirect(new URL("/login?error=google_off", req.url));
  const { url, state, verifier } = startGoogle();
  const claim = (req.nextUrl.searchParams.get("claim") ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
  const cookie = await new SignJWT({ state, verifier, claim }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("10m").sign(key());
  const res = NextResponse.redirect(url);
  res.cookies.set("al_oauth", cookie, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/auth/google", maxAge: 600 });
  return res;
}
