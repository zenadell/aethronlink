import { NextResponse, type NextRequest } from "next/server";
import { communityLinks, markJoined, validJoin } from "@/lib/community";
import { getUserId } from "@/lib/auth";

/** "Join the channel" (from the email or the pop-up): remember they tapped it, then open the channel. */
export async function GET(req: NextRequest) {
  const links = await communityLinks();
  const to = links.whatsapp ?? "https://knotfy.com";
  const u = req.nextUrl.searchParams.get("u") ?? "", s = req.nextUrl.searchParams.get("s") ?? "";
  const uid = u && validJoin(u, s) ? u : await getUserId().catch(() => null);
  if (uid) await markJoined(uid);
  return NextResponse.redirect(to, { status: 302 });
}
