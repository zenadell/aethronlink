import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { readToken } from "@/lib/tokens";
import { getUserId } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const t = await readToken("verify", req.nextUrl.searchParams.get("t") ?? "");
  if (!t) return NextResponse.redirect(new URL("/dashboard?verified=expired", req.url));
  const user = await db.user.findUnique({ where: { id: t.sub } });
  if (user && user.email === t.email && !user.emailVerifiedAt) await db.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
  const signedIn = (await getUserId()) === t.sub;
  return NextResponse.redirect(new URL(signedIn ? "/dashboard?verified=1" : "/login?verified=1", req.url));
}
