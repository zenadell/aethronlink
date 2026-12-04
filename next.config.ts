import type { NextConfig } from "next";

const POSTER_FONTS = ["./src/lib/posters/fonts/**/*"];
const SHOWCASE_FILES = ["./public/upsell/knotfy-home.jpg", "./public/upsell/knotfy-home-phone.jpg", "./public/knotfy-mark.png"];

// Once NEXT_PUBLIC_APP_URL points at the real domain, send anyone on the old *.vercel.app addresses there
// (same path, so links already shared like knotfy.vercel.app/amaka keep working).
// /api is left alone so Paystack webhooks and any old OAuth callbacks are never bounced.
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
const OLD_HOSTS = ["knotfy.vercel.app", "knotfy-temhub.vercel.app"];
const moveOffOldHost = APP_URL.startsWith("https://") && !OLD_HOSTS.some((h) => APP_URL.includes(h));

const nextConfig: NextConfig = {
  async redirects() {
    if (!moveOffOldHost) return [];
    return OLD_HOSTS.map((host) => ({
      source: "/:path((?!api/).*)",
      has: [{ type: "host" as const, value: host }],
      destination: `${APP_URL}/:path`,
      permanent: true,
    }));
  },
  // Lets a second local dev server run beside the first without sharing a build folder.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // Screenshots for AI sale capture and product photos for the post studio are
  // downsized in the browser first, but still need more than the 1 MB default.
  // Keep dynamic routes (dashboard tabs) in the client router cache for 30s so switching back and forth
  // feels instant; Server Actions with revalidatePath still refresh them immediately after any change.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
    staleTimes: { dynamic: 30, static: 180 },
  },
  // The poster renderer reads its bundled fonts from disk; make sure they ship with the functions.
  // Pages whose server actions draw posters (fonts) or make the Knotfy showcase (app screenshot + logo) need
  // those files bundled with them. The assistant draws posters from any dashboard page.
  outputFileTracingIncludes: {
    "/api/poster": POSTER_FONTS, "/api/poster/[id]": POSTER_FONTS, "/api/marketing/[id]": POSTER_FONTS, "/api/poster/signature/[id]": POSTER_FONTS, "/api/admin/ads/render": POSTER_FONTS,
    "/dashboard": POSTER_FONTS, "/dashboard/**/*": POSTER_FONTS,
    "/admin/**/*": [...POSTER_FONTS, ...SHOWCASE_FILES],
  },
};

export default nextConfig;
