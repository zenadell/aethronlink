import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { deliver } from "@/lib/mail";
import { PRESETS } from "@/lib/admin/segments";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** One announcement (a ready-made preset) to every active user: email + dashboard pop-up. Protected by CRON_SECRET.
 *  Safe to call again: the email log skips anyone already emailed, and nobody gets the pop-up twice.
 *  Each call works for about four minutes, then reports what's left. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const k = req.nextUrl.searchParams.get("preset") as keyof typeof PRESETS;
  const p = PRESETS[k];
  if (!p) return NextResponse.json({ error: "Unknown preset" }, { status: 400 });
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com";
  const key = `bc_${k}_${new Date().toISOString().slice(0, 7)}`;
  const users = await db.user.findMany({ where: { suspendedAt: null }, select: { id: true, email: true, name: true, emailTips: true } });
  const first = (n: string) => n.split(" ")[0] || "there";
  const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);
  const linkify = (h: string) => h.replace(/https:\/\/knotfy\.com\/[^\s<]*/g, (u) => `<a href="${u}">${u.replace("https://", "")}</a>`);

  // Pop-ups first (quick, all at once), only for people who don't have this one yet.
  const have = new Set((await db.userNotice.findMany({ where: { title: p.heading }, select: { userId: true } })).map((x) => x.userId));
  const paras = (u: { name: string }) => p.body.replaceAll("{first}", first(u.name)).split(/\n\s*\n/).filter((x) => !/^Hi [^,]*,$/.test(x.trim()));
  const popped = (await db.userNotice.createMany({ data: users.filter((u) => !have.has(u.id)).map((u) => ({ userId: u.id, title: p.heading, body: paras(u).slice(1, 2).join("\n\n").slice(0, 460), ctaLabel: p.cta, ctaHref: p.href })) })).count;

  const stop = Date.now() + 240_000;
  let sent = 0, skipped = 0, left = 0;
  for (const u of users) {
    if (Date.now() > stop) { left++; continue; }
    const b = p.body.replaceAll("{first}", first(u.name));
    const r = await deliver(u, "broadcast", key, p.subject, {
      preheader: b.replace(/^Hi [^,\n]*,\s*/, "").slice(0, 90), heading: p.heading,
      blocks: b.split(/\n\s*\n/).map((x) => ({ type: "p" as const, html: linkify(esc(x)).replace(/\n/g, "<br>") })),
      cta: { label: p.cta, url: `${app}${p.href}` },
    }, { tips: true }).catch(() => ({ failed: true }));
    if ("sent" in r && r.sent) sent++; else skipped++;
  }
  return NextResponse.json({ users: users.length, popped, sent, skipped, left });
}
