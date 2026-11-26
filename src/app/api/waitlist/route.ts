import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { newCode, positionOf, reservedBy } from "@/lib/launch";
import { normalizeSlug, slugError } from "@/lib/slug";

export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** How many are waiting (for the counter on the launch page). */
export async function GET() {
  const total = await db.waitlist.count().catch(() => 0);
  return NextResponse.json({ total }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}

/** Join the waiting list: { email, handle?, ref? } → their place, code and the total. Joining twice just returns your place. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; handle?: string; ref?: string };
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 120);
  if (!EMAIL.test(email)) return NextResponse.json({ ok: false, error: "Enter a real email address." }, { status: 400 });

  const existing = await db.waitlist.findUnique({ where: { email } });
  if (existing) return NextResponse.json({ ok: true, again: true, position: await positionOf(existing), code: existing.code, handle: existing.handle, total: await db.waitlist.count() });

  let handle = normalizeSlug(String(body.handle ?? ""));
  if (handle) {
    const err = slugError(handle);
    if (err) return NextResponse.json({ ok: false, field: "handle", error: err }, { status: 400 });
    if ((await db.link.findUnique({ where: { slug: handle }, select: { id: true } })) || (await reservedBy(handle)))
      return NextResponse.json({ ok: false, field: "handle", error: `knotfy.com/${handle} is already taken. Try another.` }, { status: 409 });
  } else handle = "";

  const ref = String(body.ref ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
  const inviter = ref ? await db.waitlist.findUnique({ where: { code: ref }, select: { id: true, code: true } }) : null;
  const row = await db.waitlist.create({
    data: {
      email, handle, code: newCode(), referredBy: inviter?.code ?? "",
      source: (req.headers.get("referer") ? new URL(req.headers.get("referer")!).searchParams.get("src") : null)?.slice(0, 40) ?? "",
      country: req.headers.get("x-vercel-ip-country"),
    },
  });
  if (inviter) await db.waitlist.update({ where: { id: inviter.id }, data: { refs: { increment: 1 } } });
  const position = await positionOf(row);
  const total = await db.waitlist.count();
  const { after } = await import("next/server");
  after(() => sendJoined(email, position, row.code, handle).catch(() => {}));
  return NextResponse.json({ ok: true, position, code: row.code, handle, total });
}

async function sendJoined(email: string, position: number, code: string, handle: string) {
  const { sendEmail } = await import("@/lib/email");
  const { waitlistJoinedEmail } = await import("@/lib/mail/waitlist");
  const { launchNow } = await import("@/lib/launch");
  const m = waitlistJoinedEmail({ position, code, handle, launchAt: (await launchNow()).at });
  const r = await sendEmail({ to: email, subject: m.subject, html: m.html });
  const { log } = await import("@/lib/syslog");
  log("email", r.ok ? "info" : "error", r.ok ? "waitlist welcome sent" : "waitlist welcome NOT sent", { to: email.replace(/^(.{2}).*(@.*)$/, "$1•••$2") });
}
