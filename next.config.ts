import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Screenshots for AI sale capture and product photos for the post studio are
  // downsized in the browser first, but still need more than the 1 MB default.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default nextConfig;
