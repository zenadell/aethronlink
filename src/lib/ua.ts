export type UAInfo = {
  device: "mobile" | "tablet" | "desktop";
  os: "ios" | "android" | "other";
  inApp: string | null;
  isBot: boolean;
};

const IN_APP: [RegExp, string][] = [
  [/Instagram/i, "instagram"],
  [/FBAN|FBAV|FB_IAB|FBIOS/i, "facebook"],
  [/musical_ly|BytedanceWebview|TikTok|trill/i, "tiktok"],
  [/Twitter/i, "x"],
  [/Snapchat/i, "snapchat"],
  [/LinkedInApp/i, "linkedin"],
  [/Line\//i, "line"],
  [/Telegram/i, "telegram"],
];

export function parseUA(ua: string): UAInfo {
  const isBot = /bot|crawler|spider|crawling|facebookexternalhit|WhatsApp\/|Slackbot|Discordbot|preview|curl|wget|python-requests|HeadlessChrome|GoogleOther|Google-|meta-external|okhttp|python-httpx|Go-http-client|node-fetch|axios|^node$/i.test(ua);
  const os = /iPhone|iPad|iPod/i.test(ua) ? "ios" : /Android/i.test(ua) ? "android" : "other";
  const device = /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|iPhone|Android/i.test(ua) ? "mobile" : "desktop";
  const inApp = IN_APP.find(([re]) => re.test(ua))?.[1] ?? null;
  return { device, os, inApp, isBot };
}
