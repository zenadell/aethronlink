import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { buildReport, reportEmailHtml } from "@/lib/report";

/** Preview of this week's email for the signed-in user. */
export async function GET() {
  const uid = await getUserId();
  if (!uid) return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL));
  const html = reportEmailHtml(await buildReport(uid), process.env.NEXT_PUBLIC_APP_URL!);
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
