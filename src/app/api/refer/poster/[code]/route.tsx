import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const G = "#00c46a", INK = "#06140c";
const MARK = "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><circle cx="100" cy="100" r="100" fill="#00c46a"/><g transform="translate(43 43) scale(0.57)" fill="none"><rect x="28" y="28" width="98" height="98" rx="22" stroke="#06140c" stroke-width="26"/><rect x="74" y="74" width="98" height="98" rx="22" stroke="#06140c" stroke-width="26"/><path d="M104 74H148" stroke="#00c46a" stroke-width="40"/><path d="M100 74H152" stroke="#06140c" stroke-width="26"/><path d="M52 126H96" stroke="#00c46a" stroke-width="40"/><path d="M48 126H100" stroke="#06140c" stroke-width="26"/></g></svg>`).toString("base64");

let fonts: { name: string; data: Buffer; weight: 400 | 600 | 800; style: "normal" }[] | null = null;
async function loadFonts() {
  if (fonts) return fonts;
  const dir = path.join(process.cwd(), "src/lib/posters/fonts");
  fonts = await Promise.all(([["inter-latin-400-normal.woff", 400], ["inter-latin-600-normal.woff", 600], ["inter-latin-800-normal.woff", 800]] as const)
    .map(async ([f, weight]) => ({ name: "Inter", data: await readFile(path.join(dir, f)), weight, style: "normal" as const })));
  return fonts;
}

/**
 * A seller's Refer & earn poster (1080×1350): Knotfy's pitch, "invited by <first name>" and a QR code
 * of their referral link. Public by code so WhatsApp and Instagram can show it.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
  const u = await db.user.findFirst({ where: { refCode: code }, select: { name: true } });
  if (!u) return new Response("Not found", { status: 404 });
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com";
  const link = `${app}/r/${code}`;
  const first = (u.name.trim().split(/\s+/)[0] || "a friend").slice(0, 18);
  const qr = await QRCode.toDataURL(link, { errorCorrectionLevel: "M", margin: 1, width: 400, color: { dark: "#06140cff", light: "#ffffffff" } });
  const h = (style: Record<string, unknown>, ...children: unknown[]) => ({ type: "div", key: null, props: { style: { display: "flex", ...style }, children: children.length === 1 ? children[0] : children } });
  const chip = (t: string) => h({ alignItems: "center", gap: 12, height: 58, padding: "0 24px", borderRadius: 999, background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.12)", color: "rgba(255,255,255,.9)", fontSize: 25, fontWeight: 600 }, h({ width: 9, height: 9, borderRadius: 9, background: G }), t);
  const tree = h({ width: 1080, height: 1350, background: INK, position: "relative", fontFamily: "Inter", overflow: "hidden", flexDirection: "column", padding: "84px 84px 80px" },
    h({ position: "absolute", left: 380, top: -420, width: 1100, height: 1100, borderRadius: 1100, background: "radial-gradient(circle, rgba(0,196,106,.34) 0%, rgba(0,196,106,.08) 42%, rgba(0,196,106,0) 70%)" }),
    h({ position: "absolute", left: -420, top: 820, width: 900, height: 900, borderRadius: 900, background: "radial-gradient(circle, rgba(0,196,106,.12) 0%, rgba(0,196,106,0) 70%)" }),
    h({ alignItems: "center", gap: 16, color: "white", fontSize: 40, fontWeight: 800, letterSpacing: -1 }, { type: "img", key: null, props: { src: MARK, width: 56, height: 56 } }, "knotfy"),
    h({ marginTop: 96, color: G, fontSize: 24, fontWeight: 600, letterSpacing: 5, textTransform: "uppercase" }, `Invited by ${first}`),
    h({ marginTop: 22, flexDirection: "column", color: "white", fontSize: 92, fontWeight: 800, letterSpacing: -3.6, lineHeight: 1.02 }, h({}, "One link for"), h({}, "your whole"), h({ color: G }, "business.")),
    h({ marginTop: 30, maxWidth: 820, color: "rgba(255,255,255,.7)", fontSize: 31, lineHeight: 1.4 }, "Your profile, products, all your socials and WhatsApp orders, in one link buyers trust."),
    h({ marginTop: 40, gap: 12, flexWrap: "wrap" }, chip("Profile & products"), chip("All your socials"), chip("WhatsApp orders")),
    h({ marginTop: "auto", alignItems: "center", gap: 36, padding: 28, borderRadius: 36, background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.12)" },
      h({ padding: 14, borderRadius: 22, background: "white" }, { type: "img", key: null, props: { src: qr, width: 190, height: 190 } }),
      h({ flexDirection: "column", gap: 12 },
        h({ color: "white", fontSize: 40, fontWeight: 800, letterSpacing: -1.2 }, "Scan to start free"),
        h({ color: "rgba(255,255,255,.65)", fontSize: 26 }, "7 days of Pro, free"),
        h({ marginTop: 6, alignSelf: "flex-start", alignItems: "center", height: 52, padding: "0 22px", borderRadius: 999, background: G, color: INK, fontSize: 24, fontWeight: 800 }, link.replace(/^https?:\/\//, "")))),
  );
  // ?og=1: the wide 1200×630 version that WhatsApp, X, Facebook and Telegram show as the link preview.
  if (new URL(req.url).searchParams.get("og") === "1") {
    const wide = h({ width: 1200, height: 630, background: INK, position: "relative", fontFamily: "Inter", overflow: "hidden", padding: "64px 70px", alignItems: "center", gap: 56 },
      h({ position: "absolute", left: 520, top: -520, width: 1100, height: 1100, borderRadius: 1100, background: "radial-gradient(circle, rgba(0,196,106,.34) 0%, rgba(0,196,106,.08) 42%, rgba(0,196,106,0) 70%)" }),
      h({ flexDirection: "column", flex: 1, height: "100%" },
        h({ alignItems: "center", gap: 14, color: "white", fontSize: 34, fontWeight: 800, letterSpacing: -0.8 }, { type: "img", key: null, props: { src: MARK, width: 46, height: 46 } }, "knotfy"),
        h({ marginTop: 44, color: G, fontSize: 21, fontWeight: 600, letterSpacing: 4.5, textTransform: "uppercase" }, `Invited by ${first}`),
        h({ marginTop: 16, flexDirection: "column", color: "white", fontSize: 66, fontWeight: 800, letterSpacing: -2.6, lineHeight: 1.03 }, h({}, "One link for your"), h({ color: G }, "whole business.")),
        h({ marginTop: 22, color: "rgba(255,255,255,.7)", fontSize: 25, lineHeight: 1.4, maxWidth: 640 }, "Your profile, products, all your socials and WhatsApp orders, in one link buyers trust.")),
      h({ flexDirection: "column", alignItems: "center", gap: 18, padding: 26, borderRadius: 32, background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.12)" },
        h({ padding: 12, borderRadius: 20, background: "white" }, { type: "img", key: null, props: { src: qr, width: 220, height: 220 } }),
        h({ color: "white", fontSize: 28, fontWeight: 800, letterSpacing: -0.6 }, "Scan to start free"),
        h({ alignItems: "center", height: 44, padding: "0 20px", borderRadius: 999, background: G, color: INK, fontSize: 19, fontWeight: 800 }, "7 days of Pro, free")),
    );
    return new ImageResponse(wide as never, { width: 1200, height: 630, fonts: await loadFonts(), headers: { "Cache-Control": "public, max-age=86400" } });
  }
  const dl: Record<string, string> = new URL(req.url).searchParams.get("download") === "1" ? { "Content-Disposition": `attachment; filename="knotfy-invite-${code}.png"` } : {};
  return new ImageResponse(tree as never, { width: 1080, height: 1350, fonts: await loadFonts(), headers: { "Cache-Control": "public, max-age=3600", ...dl } });
}
