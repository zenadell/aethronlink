import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";

/** A premium AI poster image. Ids are long and random; images are immutable once made. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const img = await db.posterAiImage.findUnique({ where: { id: id.slice(0, 80) } });
  if (!img) return new NextResponse("Not found", { status: 404 });
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(img.data), {
    headers: {
      "Content-Type": img.mime, "Cache-Control": "public, max-age=31536000, immutable",
      ...(download ? { "Content-Disposition": `attachment; filename="knotfy-poster.${img.mime.includes("png") ? "png" : "jpg"}"` } : {}),
    },
  });
}
