import { NextResponse, type NextRequest } from "next/server";
import { getUserId } from "@/lib/auth";
import { normalizePhone, phoneOwner, PHONE_TAKEN } from "@/lib/phone";

export const dynamic = "force-dynamic";

/** Live check for the link form: is this WhatsApp number free, mine, or on another account? Signed-in only. */
export async function GET(req: NextRequest) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ ok: true, reason: null }, { status: 401 });
  const phone = normalizePhone(req.nextUrl.searchParams.get("n") ?? "", req.nextUrl.searchParams.get("c") ?? "NG");
  if (!phone) return NextResponse.json({ ok: true, reason: null });
  const o = await phoneOwner(phone, userId);
  if (o?.owner === "other") return NextResponse.json({ ok: false, reason: PHONE_TAKEN });
  if (o?.owner === "mine") return NextResponse.json({ ok: true, reason: `You already use this number on ${o.slug}. That's fine for another brand.` });
  return NextResponse.json({ ok: true, reason: null });
}
