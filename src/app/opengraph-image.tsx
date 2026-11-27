import { ImageResponse } from "next/og";

export const alt = "Knotfy — trusted business profiles that turn social posts into WhatsApp sales";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The share preview used by WhatsApp, Facebook, Instagram/Meta and X for the main Knotfy website. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", overflow: "hidden", background: "#06110b", color: "white", padding: "66px 76px", fontFamily: "Arial, sans-serif" }}>
        <div style={{ position: "absolute", width: 720, height: 720, borderRadius: 9999, right: -175, top: -250, background: "radial-gradient(circle, rgba(0,196,106,.55) 0%, rgba(0,196,106,.12) 35%, transparent 70%)" }} />
        <div style={{ position: "absolute", width: 580, height: 580, borderRadius: 9999, left: -230, bottom: -380, border: "1px solid rgba(92,240,166,.25)" }} />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 34, fontWeight: 700, letterSpacing: -1.4 }}>
            <div style={{ display: "flex", width: 52, height: 52, alignItems: "center", justifyContent: "center", borderRadius: 26, background: "#00c46a", color: "#06140c", fontSize: 28, fontWeight: 800 }}>K</div>
            knotfy
          </div>
          <div style={{ marginTop: 90, display: "flex", maxWidth: 910, fontSize: 72, lineHeight: 1.02, letterSpacing: -4, fontWeight: 700 }}>
            Turn every social post into a trusted WhatsApp sale.
          </div>
          <div style={{ marginTop: 35, display: "flex", maxWidth: 820, fontSize: 28, lineHeight: 1.35, color: "rgba(255,255,255,.72)" }}>
            One professional business profile link—plus trust, tracking, AI and promotion tools to grow your business.
          </div>
          <div style={{ marginTop: "auto", display: "flex", fontSize: 22, color: "#7dffbf", letterSpacing: 1 }}>NOT A MARKETPLACE · YOUR BUSINESS, MADE PROFESSIONAL</div>
        </div>
      </div>
    ),
    size,
  );
}
