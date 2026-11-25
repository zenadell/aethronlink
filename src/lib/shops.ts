/** v2 Shop button: recognise common store platforms so the button can say where it goes. */
const KNOWN: [RegExp, string][] = [
  [/(^|\.)shoppwith\.com$/, "Shoppwith"], [/(^|\.)selar\.(co|com)$/, "Selar"], [/(^|\.)bumpa\.(shop|com)$/, "Bumpa"],
  [/(^|\.)myshopify\.com$|(^|\.)shopify\.com$/, "Shopify"], [/(^|\.)paystack\.(shop|com)$/, "Paystack store"], [/(^|\.)flutterwave\.(store|com)$/, "Flutterwave store"],
  [/(^|\.)etsy\.com$/, "Etsy"], [/(^|\.)jumia\./, "Jumia"], [/(^|\.)amazon\./, "Amazon"], [/(^|\.)ebay\./, "eBay"], [/(^|\.)wix(site)?\.com$/, "Wix"], [/(^|\.)square\.site$/, "Square"],
];

/** A clean https store URL, or null if it isn't one. */
export function cleanShopUrl(raw: string): string | null {
  let v = raw.trim();
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes(".") || /(^|\.)knotfy\.(com|vercel\.app)$/.test(u.hostname)) return null;
    u.protocol = "https:";
    return u.toString().slice(0, 300);
  } catch { return null; }
}

export function shopName(url: string) {
  try { const h = new URL(url).hostname.replace(/^www\./, ""); return KNOWN.find(([re]) => re.test(h))?.[1] ?? h; } catch { return "Online store"; }
}
