import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { reservedBy } from "@/lib/launch";
import { normalizeSlug, slugError } from "@/lib/slug";

export const dynamic = "force-dynamic";

/** After joining: reserve knotfy.com/<handle> for this waitlist place (identified by its private code). Once only. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { code?: string; handle?: string };
  const code = String(body.code ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
  const w = code ? await db.waitlist.findUnique({ where: { code } }) : null;
  if (!w) return NextResponse.json({ ok: false, error: "We couldn't find your place on the list. Refresh and join again." }, { status: 404 });
  if (w.handle) return NextResponse.json({ ok: true, handle: w.handle });
  const handle = normalizeSlug(String(body.handle ?? ""));
  const err = slugError(handle);
  if (err) return NextResponse.json({ ok: false, error: err }, { status: 400 });
  if ((await db.link.findUnique({ where: { slug: handle }, select: { id: true } })) || (await reservedBy(handle)))
    return NextResponse.json({ ok: false, error: `knotfy.com/${handle} is taken. Try another.` }, { status: 409 });
  await db.waitlist.update({ where: { id: w.id }, data: { handle } });
  const { after } = await import("next/server");
  after(async () => {
    const { sendEmail } = await import("@/lib/email");
    const { waitlistNameEmail } = await import("@/lib/mail/waitlist");
    const { launchNow, positionOf } = await import("@/lib/launch");
    const m = waitlistNameEmail({ handle, code: w.code, position: await positionOf(w), launchAt: (await launchNow()).at });
    await sendEmail({ to: w.email, subject: m.subject, html: m.html }).catch(() => {});
  });
  return NextResponse.json({ ok: true, handle });
}
