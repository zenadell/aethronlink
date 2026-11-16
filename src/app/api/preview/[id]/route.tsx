import { ImageResponse } from "next/og";
import { db } from "@/lib/db";

export const runtime = "nodejs";

/**
 * The image WhatsApp, Instagram, X and Facebook show when a link is pasted.
 * The seller's own photo if they uploaded one; otherwise a clean branded card,
 * so a shared link is never a blank grey box.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const link = await db.link.findUnique({
    where: { id: (await params).id },
    select: { title: true, previewImage: true, previewText: true, bio: true, city: true, status: true },
  });
  if (!link || link.status !== "active") return new Response("Not found", { status: 404 });

  const cache = { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" };
  const auto = new URL(req.url).searchParams.get("auto") === "1"; // owner preview of the generated card
  if (link.previewImage && !auto) {
    return new Response(new Uint8Array(link.previewImage), { headers: { "Content-Type": "image/jpeg", ...cache } });
  }

  const initial = link.title.trim().charAt(0).toUpperCase() || "W";
  const line = (link.previewText || link.bio || "Tap to chat on WhatsApp").slice(0, 110);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "linear-gradient(135deg, #e7f8ef 0%, #f5f5f7 45%, #e9efff 100%)", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div style={{ width: 120, height: 120, borderRadius: 36, background: "linear-gradient(180deg,#16c07a,#0a9f5c)", color: "#fff", fontSize: 64, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{initial}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 64, fontWeight: 700, color: "#1d1d1f", letterSpacing: -2, lineHeight: 1.05, maxWidth: 880 }}>{link.title.slice(0, 40)}</div>
            {link.city ? <div style={{ fontSize: 30, color: "#6e6e73", marginTop: 8 }}>{link.city}</div> : null}
          </div>
        </div>
        <div style={{ fontSize: 38, color: "#424245", lineHeight: 1.3, maxWidth: 1000 }}>{line}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, background: "#0a9f5c", color: "#fff", borderRadius: 999, padding: "18px 34px", fontSize: 32, fontWeight: 600 }}>Chat on WhatsApp →</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: cache },
  );
}
