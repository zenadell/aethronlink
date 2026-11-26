import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { buildReport, reportEmailHtml } from "@/lib/report";
import { sendEmail } from "@/lib/email";
import { fmtMoney } from "@/lib/money";
import { limitsFor } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Runs every Monday (see vercel.json). Protected by CRON_SECRET. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const app = process.env.NEXT_PUBLIC_APP_URL!;
  if (!(await (await import("@/lib/features")).featureOn("report"))) return NextResponse.json({ skipped: "report switched off" });
  const users = await db.user.findMany({ where: { weeklyReport: true, links: { some: {} } }, select: { id: true, email: true, plan: true, planExpiresAt: true } });
  let sent = 0, skipped = 0, failed = 0;
  for (const u of users) {
    if (!limitsFor(u).weeklyEmail) { skipped++; continue; }
    try {
      const r = await buildReport(u.id);
      if (!r.totals.chats && !r.totals.sales) { skipped++; continue; } // don't email empty reports
      const subject = r.totals.revenue
        ? `You made ${fmtMoney(r.totals.revenue, r.user.currency)} this week`
        : `${r.totals.chats} WhatsApp chats this week`;
      const res = await sendEmail({ to: u.email, subject, html: reportEmailHtml(r, app) });
      if (res.ok) sent++; else failed++;
    } catch (e) {
      console.error("weekly-report", u.id, e);
      failed++;
    }
  }
  return NextResponse.json({ users: users.length, sent, skipped, failed });
}
