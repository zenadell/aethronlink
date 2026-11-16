import { NextResponse, type NextRequest } from "next/server";
import QRCode from "qrcode";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const uid = await getUserId();
  if (!uid) return new NextResponse("Unauthorized", { status: 401 });
  const sp = req.nextUrl.searchParams;
  const link = await db.link.findFirst({ where: { id: sp.get("link") ?? "", userId: uid } });
  if (!link) return new NextResponse("Not found", { status: 404 });
  const ch = sp.get("ch");
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/${link.slug}${ch ? `/${ch}` : ""}`;
  const fmt = sp.get("fmt") === "png" ? "png" : "svg";
  const opts = { errorCorrectionLevel: "M" as const, margin: 2, color: { dark: "#0b110eff", light: "#ffffffff" } };
  const name = `aethronlink-${link.slug}${ch ? "-" + ch : ""}`;
  const dl: Record<string, string> = sp.get("dl") ? { "Content-Disposition": `attachment; filename="${name}.${fmt}"` } : {};
  if (fmt === "png") {
    const buf = await QRCode.toBuffer(url, { ...opts, width: 1200 });
    return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "image/png", ...dl } });
  }
  const svg = await QRCode.toString(url, { ...opts, type: "svg" });
  return new NextResponse(svg, { headers: { "Content-Type": "image/svg+xml", ...dl } });
}
