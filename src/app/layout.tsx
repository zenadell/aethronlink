import type { Metadata, Viewport } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", axes: ["opsz"] });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com"),
  title: "Knotfy: the WhatsApp link, page, AI agent and ads for sellers",
  applicationName: "Knotfy",
  description:
    "Knotfy gives every WhatsApp seller one professional link to their whole business (profile, products, every social and WhatsApp), a page buyers trust, tracking that shows which post sold, an AI agent, and Instagram and Facebook ads run for them. 7-day free trial.",
  keywords: ["WhatsApp business link", "wa.me link alternative", "WhatsApp ads Nigeria", "WhatsApp sales tracking", "AI agent for sellers", "Instagram seller tools", "WhatsApp link with picture", "small business AI Nigeria", "sell on WhatsApp"],
  openGraph: { siteName: "Knotfy", type: "website", title: "Turn every post into a WhatsApp sale", description: "A professional WhatsApp link, a business page, sales tracking, an AI agent and ads we run for you. All in one place." },
  twitter: { card: "summary_large_image" },
};

const LENS_MAP = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">
    <defs>
      <linearGradient id="r" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>
      <linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#0f0"/></linearGradient>
      <filter id="b"><feGaussianBlur stdDeviation="7"/></filter>
    </defs>
    <rect width="100" height="100" fill="url(#r)"/>
    <rect width="100" height="100" fill="url(#g)" style="mix-blend-mode:screen"/>
    <rect x="14" y="14" width="72" height="72" rx="20" fill="#808000" filter="url(#b)"/>
  </svg>`,
);

// maximumScale stops iOS auto-zooming on focus; people can still pinch-zoom (iOS ignores it for pinch).
export const viewport: Viewport = { themeColor: "#f5f5f7", colorScheme: "light", width: "device-width", initialScale: 1, maximumScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body>
        {/* Liquid-glass lens: a displacement map that is neutral in the middle and ramps at the edges,
            so whatever sits behind a .lg element bends at the rim like a real lens (Chromium). */}
        <svg aria-hidden width="0" height="0" style={{ position: "absolute" }}>
          <filter id="lg-lens" x="0" y="0" width="100%" height="100%" filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
            <feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" href={LENS_MAP} />
            <feDisplacementMap in="SourceGraphic" in2="map" scale="-0.14" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
        {children}
      </body>
    </html>
  );
}
