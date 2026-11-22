/** One place for the brand, so a future domain move is a one-line change. */
export const BRAND = "Knotfy";
export const BRAND_HOST = (process.env.NEXT_PUBLIC_APP_URL || "https://knotfy.com").replace(/^https?:\/\//, "").replace(/\/$/, "");
