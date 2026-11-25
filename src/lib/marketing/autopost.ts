import "server-only";
import { db } from "../db";
import { log } from "../syslog";
import { publish, PLATFORMS_OF, type PlatformResult, type Social } from "../social";
import { expireWaitingDesigns, lagosDay, parseCaptions } from "./writer";

/**
 * Posting the day's launch-script post to the connected accounts. Two runs a day (Lagos time):
 * 8am X + LinkedIn (their audiences read in the morning), 7pm Facebook, Instagram, Threads and TikTok
 * (Nigerian audiences are most active in the evening). On a designer day that is still waiting for the
 * founder's OK, the morning platforms wait for the evening run. "Ask me first" posts only approved posts.
 */

const MODE_KEY = "social:mode";
export type PostMode = "ask" | "auto";
export async function postMode(): Promise<PostMode> {
  const r = await db.setting.findUnique({ where: { key: MODE_KEY } }).catch(() => null);
  return r?.value === "auto" ? "auto" : "ask";
}
export async function setPostMode(m: PostMode) {
  await db.setting.upsert({ where: { key: MODE_KEY }, update: { value: m }, create: { key: MODE_KEY, value: m } });
}

const SLOT: Record<"morning" | "evening", Social[]> = { morning: ["x", "linkedin"], evening: ["meta", "threads", "tiktok", "x", "linkedin"] };
const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || "https://knotfy.com").replace(/\/$/, "");

/** Posts one marketing post to the given accounts (skipping ones it already went out on). */
export async function postToSocials(id: string, only: Social[]) {
  const p = await db.marketingPost.findUnique({ where: { id }, select: { id: true, captions: true, results: true, postedTo: true, updatedAt: true } });
  if (!p) return { error: "Post not found." };
  const done = JSON.parse(p.results || "{}") as Record<string, PlatformResult>;
  const todo = only.filter((s) => !PLATFORMS_OF[s].every((k) => done[k]?.ok));
  if (!todo.length) return { results: {} };
  const imageUrl = `${appUrl()}/api/marketing/${p.id}?format=jpg&v=${p.updatedAt.getTime()}`;
  const res = await fetch(imageUrl);
  if (!res.ok) return { error: `The post image couldn't be loaded (${res.status}).` };
  const image = Buffer.from(await res.arrayBuffer());
  const captions = Object.fromEntries(Object.entries(parseCaptions(p.captions)).map(([k, v]) => [k, String(v ?? "")]));
  const results = await publish({ imageUrl, image, captions }, todo);
  const merged = { ...done, ...results };
  const posted = new Set([...p.postedTo.split(",").filter(Boolean), ...Object.entries(results).filter(([, v]) => v.ok).map(([k]) => k)]);
  await db.marketingPost.update({ where: { id }, data: { results: JSON.stringify(merged), postedTo: [...posted].join(","), ...(posted.size ? { status: "posted" } : {}) } });
  return { results };
}

/** The scheduled run. */
export async function runSlot(slot: "morning" | "evening") {
  await expireWaitingDesigns().catch(() => null);
  const day = lagosDay();
  const post = await db.marketingPost.findFirst({ where: { day, status: { not: "skipped" } }, orderBy: [{ source: "asc" }, { createdAt: "desc" }], select: { id: true, status: true, design: true } });
  if (!post) { log("social", "info", `${slot} run: no post for today`); return { posted: false, reason: "no post" }; }
  const mode = await postMode();
  if (mode === "ask" && post.status !== "approved" && post.status !== "posted") { log("social", "info", `${slot} run: today's post isn't approved yet (Ask me first)`); return { posted: false, reason: "not approved" }; }
  // Waiting for the designer poster: the morning platforms go out with it in the evening instead.
  if (slot === "morning" && (post.design === "waiting" || post.design === "working")) { log("social", "info", "morning run: waiting for today's designer poster"); return { posted: false, reason: "designer pending" }; }
  const connected = (await db.socialConnection.findMany({ where: { status: "connected" }, select: { platform: true } })).map((r) => r.platform as Social);
  const only = SLOT[slot].filter((s) => connected.includes(s));
  if (!only.length) return { posted: false, reason: "nothing connected" };
  const r = await postToSocials(post.id, only);
  return { posted: true, ...r };
}
