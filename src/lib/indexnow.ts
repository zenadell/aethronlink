import "server-only";
import { after } from "next/server";

/**
 * IndexNow: tells Bing, Yandex, Seznam and others the moment a public page changes, so new and updated
 * seller pages show up in Bing (and the AI answers built on it, like ChatGPT search) within hours.
 * The key is public by design; it's also served as /<key>.txt from public/.
 */
const KEY = process.env.INDEXNOW_KEY || "1095b1be6f48a3e24f55a75a159669da";

export function pingIndexNow(paths: string[]) {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  if (!base.startsWith("https://") || !process.env.VERCEL || !paths.length) return; // production only
  const host = new URL(base).host;
  const urlList = [...new Set(paths)].map((p) => `${base}${p}`);
  const send = () => fetch("https://api.indexnow.org/indexnow", {
    method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key: KEY, keyLocation: `${base}/${KEY}.txt`, urlList }),
  }).then((r) => { if (!r.ok && r.status !== 202) console.warn("[indexnow]", r.status); }).catch(() => {});
  try { after(send); } catch { void send(); }
}

/** The public pages a seller's listing appears on: their page, their category, their city pages, Explore. */
export function listingPaths(l: { slug: string; category: string; city: string }) {
  const city = (l.city.split(",").pop() ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const cat = l.category && l.category !== "other" ? l.category : "";
  return [`/p/${l.slug}`, "/explore", "/llms.txt", ...(cat ? [`/explore/${cat}`] : []), ...(city ? [`/explore/all/${city}`] : []), ...(cat && city ? [`/explore/${cat}/${city}`] : [])];
}
