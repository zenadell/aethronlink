import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { categoryName } from "@/lib/categories";
import { initialsOf, MONOGRAM } from "@/components/avatar";

export const runtime = "nodejs";

const dataUrl = (b: Uint8Array) => `data:image/jpeg;base64,${Buffer.from(b).toString("base64")}`;

/**
 * The image WhatsApp, Instagram, X and Facebook show when a link is pasted.
 * 1. The seller's own preview picture, if they set one.
 * 2. Otherwise a card built from their profile: cover photo, logo (or Google photo), name, place, one line.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const link = await db.link.findUnique({
    where: { id },
    select: { title: true, previewImage: true, previewText: true, bio: true, city: true, category: true, categoryLabel: true, status: true, user: { select: { avatarUrl: true } } },
  });
  if (!link || link.status !== "active") return new Response("Not found", { status: 404 });

  const cache = { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" };
  const auto = new URL(req.url).searchParams.get("auto") === "1"; // owner preview of the generated card
  if (link.previewImage && !auto) {
    return new Response(new Uint8Array(link.previewImage), { headers: { "Content-Type": "image/jpeg", ...cache } });
  }

  const [logo, cover] = await Promise.all([
    db.linkPhoto.findFirst({ where: { linkId: id, kind: "logo" }, select: { data: true } }),
    db.linkPhoto.findFirst({ where: { linkId: id, kind: "photo" }, orderBy: { position: "asc" }, select: { data: true } }),
  ]);
  const logoSrc = logo ? dataUrl(logo.data) : link.user.avatarUrl;
  const coverSrc = cover ? dataUrl(cover.data) : null;
  const initial = initialsOf(link.title);
  const meta = [link.category && link.category !== "other" ? categoryName(link.category) : link.categoryLabel, link.city].filter(Boolean).join(" · ");
  // The card's font has no emoji or symbol glyphs, and line breaks made lines overlap: keep it to clean
  // text on one flowing line, cut at a word.
  const clean = (link.previewText || link.bio || "").replace(/[\p{Extended_Pictographic}\p{So}\u200d\ufe0f]/gu, "").replace(/\s*\n+\s*/g, " · ").replace(/\s{2,}/g, " ").replace(/^[\s·|]+|[\s·|]+$/g, "").trim();
  const line = clean.length > 110 ? `${clean.slice(0, 110).replace(/\s+\S*$/, "")}…` : clean || "Tap to chat on WhatsApp";

  const Logo = ({ size }: { size: number }) => (
    <div style={{ width: size, height: size, borderRadius: size, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", background: logoSrc ? "#0f2a1e" : MONOGRAM.bg, border: "6px solid #ffffff", boxShadow: "0 12px 30px rgba(0,0,0,.18)" }}>
      {logoSrc
        ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logoSrc} width={size} height={size} style={{ objectFit: "cover" }} alt="" />
        : <div style={{ color: "#fff", fontSize: size * (initial.length > 1 ? 0.34 : 0.42), fontWeight: 600, letterSpacing: -1 }}>{initial}</div>}
    </div>
  );

  return new ImageResponse(
    coverSrc ? (
      // With a cover photo: photo on the right, identity on the left.
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff", fontFamily: "sans-serif" }}>
        <div style={{ width: 640, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 64px" }}>
          <Logo size={132} />
          <div style={{ marginTop: 32, fontSize: 60, fontWeight: 700, color: "#111814", letterSpacing: -2, lineHeight: 1.05 }}>{link.title.slice(0, 32)}</div>
          {meta ? <div style={{ marginTop: 10, fontSize: 28, color: "#6b716d" }}>{meta}</div> : null}
          <div style={{ marginTop: 24, fontSize: 30, color: "#3a413c", lineHeight: 1.35 }}>{line}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverSrc} width={560} height={630} style={{ objectFit: "cover" }} alt="" />
      </div>
    ) : (
      // No photos yet: a calm, neutral card with the logo or Google photo.
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", padding: "0 96px", background: "#f6f6f3", fontFamily: "sans-serif" }}>
        <Logo size={220} />
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 64, maxWidth: 720 }}>
          <div style={{ fontSize: 72, fontWeight: 700, color: "#111814", letterSpacing: -2.5, lineHeight: 1.04 }}>{link.title.slice(0, 28)}</div>
          {meta ? <div style={{ marginTop: 12, fontSize: 30, color: "#6b716d" }}>{meta}</div> : null}
          <div style={{ marginTop: 28, fontSize: 32, color: "#3a413c", lineHeight: 1.35 }}>{line}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: cache },
  );
}
