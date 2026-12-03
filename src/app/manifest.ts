import type { MetadataRoute } from "next";
import { featureOn } from "@/lib/features";

// Re-read every minute, so switching "Home-screen app" on in Admin takes effect without a deploy.
export const revalidate = 60;

/**
 * Knotfy on the home screen: opens straight to the seller's dashboard, full screen like an app
 * (no browser bar). Sellers kept losing the dashboard in their browser tabs; this gives them an icon.
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  // Off (Admin → Features): a plain manifest, so browsers don't offer to install Knotfy yet.
  const on = await featureOn("homeApp").catch(() => false);
  return {
    id: "/dashboard",
    name: "Knotfy",
    short_name: "Knotfy",
    description: "Your Knotfy dashboard: your page, your chats and your sales.",
    start_url: "/dashboard?src=homescreen",
    scope: "/",
    display: on ? "standalone" : "browser",
    orientation: "portrait",
    background_color: "#f5f5f7",
    theme_color: "#f5f5f7",
    icons: [
      { src: "/icon1.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icon-192-maskable.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/app-icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      // Android themed icons (and anything that recolours icons): a white knot on transparent.
      { src: "/app-icon-512-monochrome.png", sizes: "512x512", type: "image/png", purpose: "monochrome" },
    ],
  };
}
