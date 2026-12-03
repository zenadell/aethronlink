import type { MetadataRoute } from "next";

/**
 * Knotfy on the home screen: opens straight to the seller's dashboard, full screen like an app
 * (no browser bar). Sellers kept losing the dashboard in their browser tabs; this gives them an icon.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard",
    name: "Knotfy",
    short_name: "Knotfy",
    description: "Your Knotfy dashboard: your page, your chats and your sales.",
    start_url: "/dashboard?src=homescreen",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f5f7",
    theme_color: "#f5f5f7",
    icons: [
      { src: "/icon1.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icon-192-maskable.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/app-icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
