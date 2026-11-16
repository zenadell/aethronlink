import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { readToken } from "@/lib/tokens";

async function unsubscribe(token: string) {
  const t = await readToken("unsub", token);
  if (!t) return false;
  await db.user.updateMany({ where: { id: t.sub }, data: t.what === "report" ? { weeklyReport: false } : { emailTips: false } });
  return true;
}

/** One-click unsubscribe (RFC 8058) from mail clients. */
export async function POST(req: NextRequest) {
  return new NextResponse(null, { status: (await unsubscribe(req.nextUrl.searchParams.get("t") ?? "")) ? 200 : 400 });
}

export async function GET(req: NextRequest) {
  const ok = await unsubscribe(req.nextUrl.searchParams.get("t") ?? "");
  const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsubscribed</title>
<body style="margin:0;min-height:100dvh;display:grid;place-items:center;background:#f5f5f7;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#1d1d1f;padding:20px">
<div style="max-width:380px;background:#fff;border-radius:24px;padding:32px 28px;text-align:center;box-shadow:0 12px 40px -18px rgba(0,0,0,.2)">
<h1 style="margin:0;font-size:22px">${ok ? "You're unsubscribed" : "This link has expired"}</h1>
<p style="color:#6e6e73;line-height:1.5">${ok ? "You won't get tips and reminders anymore. Important emails about your account and payments still arrive." : "Change your email preferences from Settings in your dashboard."}</p>
<a href="/dashboard/settings" style="display:inline-block;margin-top:8px;padding:12px 20px;border-radius:999px;background:#1d1d1f;color:#fff;text-decoration:none;font-weight:600">Email settings</a></div></body>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
