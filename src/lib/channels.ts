export const CHANNEL_PRESETS = [
  { key: "ig", name: "Instagram bio", prefix: "IG" },
  { key: "status", name: "WhatsApp Status", prefix: "ST" },
  { key: "tt", name: "TikTok", prefix: "TT" },
  { key: "fb", name: "Facebook", prefix: "FB" },
  { key: "x", name: "X (Twitter)", prefix: "X" },
  { key: "qr", name: "Flyer / QR code", prefix: "QR" },
  { key: "web", name: "Website", prefix: "WEB" },
  { key: "ads", name: "Paid ads", prefix: "AD" },
] as const;

export const DIRECT = { key: "", name: "Direct link", prefix: "D" };
