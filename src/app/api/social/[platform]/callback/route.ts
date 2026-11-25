import { NextResponse, type NextRequest } from "next/server";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { finishConnect, isSocial } from "@/lib/social";
import { errInfo, log } from "@/lib/syslog";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Where the platform sends the founder back after "Allow". */
export async function GET(req: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const admin = await requireAdmin();
  const p = (await params).platform;
  const base = process.env.NEXT_PUBLIC_APP_URL || req.url;
  const back = (q: string) => { const r = NextResponse.redirect(new URL(`/admin/marketing?${q}#accounts`, base)); r.cookies.delete({ name: `kn_social_${p}`, path: "/api/social" }); return r; };
  if (!isSocial(p)) return back("social=unknown");
  const u = req.nextUrl.searchParams;
  const denied = u.get("error_description") || u.get("error");
  if (denied) return back(`social=${p}&err=${encodeURIComponent(`The platform said: ${denied}`.slice(0, 200))}`);
  let saved: { state?: string; verifier?: string } = {};
  try { saved = JSON.parse(req.cookies.get(`kn_social_${p}`)?.value ?? "{}"); } catch { /* none */ }
  if (!saved.state || saved.state !== u.get("state")) return back(`social=${p}&err=${encodeURIComponent("The sign-in took too long or came from another tab. Press Connect again.")}`);
  try {
    const name = await finishConnect(p, u.get("code") ?? "", saved.verifier ?? "");
    await audit(admin.id, "social.connect", p, name);
    return back(`social=${p}&ok=1`);
  } catch (e) {
    const msg = (e as Error).message.slice(0, 240);
    log("social", "error", `connecting ${p} failed`, { error: errInfo(e) });
    await db.socialConnection.update({ where: { platform: p }, data: { status: "error", lastError: msg } }).catch(() => null);
    return back(`social=${p}&err=${encodeURIComponent(msg)}`);
  }
}
