import type { NextConfig } from "next";

const POSTER_FONTS = ["./src/lib/posters/fonts/**/*"];

const nextConfig: NextConfig = {
  // Lets a second local dev server run beside the first without sharing a build folder.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // Screenshots for AI sale capture and product photos for the post studio are
  // downsized in the browser first, but still need more than the 1 MB default.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // The poster renderer reads its bundled fonts from disk; make sure they ship with the functions.
  outputFileTracingIncludes: { "/api/poster": POSTER_FONTS, "/api/poster/[id]": POSTER_FONTS },
};

export default nextConfig;
