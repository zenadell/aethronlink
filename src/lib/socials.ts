/** Social profiles a seller can show on their Knotfy profile page. Shared by server and client. */
export type SocialKey = "instagram" | "tiktok" | "x" | "facebook" | "youtube" | "snapchat" | "linkedin" | "threads" | "telegram" | "wachannel" | "wagroup" | "website";
export type Social = { p: SocialKey; h: string };

export const PLATFORMS: Record<SocialKey, { name: string; color: string; placeholder: string; url: (h: string) => string; show: (h: string) => string }> = {
  instagram: { name: "Instagram", color: "#e1306c", placeholder: "@yourbrand", url: (h) => `https://instagram.com/${h}`, show: (h) => `@${h}` },
  tiktok: { name: "TikTok", color: "#111111", placeholder: "@yourbrand", url: (h) => `https://www.tiktok.com/@${h}`, show: (h) => `@${h}` },
  x: { name: "X", color: "#111111", placeholder: "@yourbrand", url: (h) => `https://x.com/${h}`, show: (h) => `@${h}` },
  facebook: { name: "Facebook", color: "#1877f2", placeholder: "yourbrand", url: (h) => `https://facebook.com/${h}`, show: (h) => h },
  youtube: { name: "YouTube", color: "#ff0000", placeholder: "@yourbrand", url: (h) => `https://youtube.com/@${h}`, show: (h) => `@${h}` },
  snapchat: { name: "Snapchat", color: "#f7c600", placeholder: "yourbrand", url: (h) => `https://snapchat.com/add/${h}`, show: (h) => h },
  linkedin: { name: "LinkedIn", color: "#0a66c2", placeholder: "company/yourbrand or in/yourname", url: (h) => `https://www.linkedin.com/${h.includes("/") ? h : `in/${h}`}`, show: (h) => h.replace(/^(in|company)\//, "") },
  threads: { name: "Threads", color: "#111111", placeholder: "@yourbrand", url: (h) => `https://threads.net/@${h}`, show: (h) => `@${h}` },
  telegram: { name: "Telegram", color: "#229ed9", placeholder: "@yourchannel", url: (h) => `https://t.me/${h}`, show: (h) => `@${h}` },
  wachannel: { name: "WhatsApp channel", color: "#25d366", placeholder: "Paste your channel link", url: (h) => `https://whatsapp.com/channel/${h}`, show: () => "Join my channel" },
  wagroup: { name: "WhatsApp group", color: "#25d366", placeholder: "Paste your group invite link", url: (h) => `https://chat.whatsapp.com/${h}`, show: () => "Join my group" },
  website: { name: "Website", color: "#0f2a1e", placeholder: "yourbrand.com", url: (h) => (/^https?:\/\//.test(h) ? h : `https://${h}`), show: (h) => h.replace(/^https?:\/\//, "").replace(/\/$/, "") },
};
export const SOCIAL_KEYS = Object.keys(PLATFORMS) as SocialKey[];
export const MAX_SOCIALS = 12;

/** Clean what a seller typed ("@Amaka.Bags", a full profile URL…) into a handle. */
export function cleanHandle(p: SocialKey, raw: string) {
  let h = raw.trim();
  if (p === "website") return h.replace(/\s+/g, "").slice(0, 120);
  // WhatsApp channel / group: keep only the code from the link they paste.
  if (p === "wachannel") return (h.match(/channel\/([A-Za-z0-9]+)/)?.[1] ?? h.replace(/[^A-Za-z0-9]/g, "")).slice(0, 40);
  if (p === "wagroup") return (h.match(/chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]+)/)?.[1] ?? h.replace(/[^A-Za-z0-9]/g, "")).slice(0, 40);
  h = h.replace(/^https?:\/\/(www\.)?[^/]+\//i, "").replace(/^@/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
  if (p === "linkedin") return h.replace(/[^a-zA-Z0-9._\-/]/g, "").slice(0, 80);
  if (p === "tiktok" || p === "youtube" || p === "threads") h = h.replace(/^@/, "");
  return h.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 40);
}

/** Saved socials, plus the older Instagram/TikTok fields so nothing a seller entered before is lost. */
export function readSocials(json: string, legacy: { instagram?: string; tiktok?: string } = {}): Social[] {
  let list: Social[] = [];
  try {
    const v = JSON.parse(json || "[]");
    if (Array.isArray(v)) list = v.filter((x) => x && SOCIAL_KEYS.includes(x.p) && typeof x.h === "string" && x.h.trim()).map((x) => ({ p: x.p, h: x.h }));
  } catch {}
  for (const p of ["instagram", "tiktok"] as const) {
    const h = legacy[p]?.replace(/^@/, "").trim();
    if (h && !list.some((x) => x.p === p)) list.push({ p, h });
  }
  return list.slice(0, MAX_SOCIALS);
}
