import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handleJoin, handleRedirect } from "@/lib/redirect";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string; channel: string }> }) {
  const { slug, channel } = await params;
  if (channel.toLowerCase() === "shop") {
    // v2 Shop button: count the tap, then open the seller's store. No store: their profile.
    const link = await db.link.findUnique({ where: { slug: slug.toLowerCase() }, select: { id: true, slug: true, shopUrl: true, status: true } });
    if (link?.status === "active" && link.shopUrl) {
      const bot = /bot|crawler|spider|preview|facebookexternalhit|WhatsApp\//i.test(req.headers.get("user-agent") ?? "");
      const via = (req.nextUrl.searchParams.get("via") ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
      if (!bot) await db.shopTap.create({ data: { linkId: link.id, via } }).catch(() => {});
      return NextResponse.redirect(link.shopUrl, { status: 302 });
    }
    if (link) return NextResponse.redirect(new URL(`/p/${link.slug}`, req.url), { status: 302 });
  }
  if (channel.toLowerCase() === "join") {
    const res = await handleJoin(req, slug);
    if (res) return res;
  }
  return handleRedirect(req, slug, channel);
}
