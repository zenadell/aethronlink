import "server-only";
import { db } from "./db";
import { decrypt, encrypt } from "./ai-keys";

/**
 * Instagram look-ups through Meta's official Graph API ("Business Discovery"): Knotfy's own Instagram
 * business account, connected in Admin → Social checks, can look up other business and creator accounts
 * by username. No scraping, no logged-in robot account.
 * What it can and can't tell us: "found" means a real business/creator account with that exact username.
 * Not found means EITHER no such account OR a personal account (Meta won't say which), so it is never
 * treated as broken on its own; those links stay on the team's check list.
 */
const KEY = "ig:graph";
type Cfg = { igId: string; token: string };

export async function igConfig(): Promise<Cfg | null> {
  const row = await db.setting.findUnique({ where: { key: KEY } }).catch(() => null);
  if (!row) return null;
  try { return JSON.parse(decrypt(row.value)) as Cfg; } catch { return null; }
}

export async function saveIgConfig(igId: string, token: string) {
  const value = encrypt(JSON.stringify({ igId: igId.trim(), token: token.trim() }));
  await db.setting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}
export const forgetIgConfig = () => db.setting.deleteMany({ where: { key: KEY } });

export type IgResult = { status: "found"; username: string; name: string; followers: number | null } | { status: "not_found" } | { status: "auth"; message: string } | { status: "error"; message: string } | { status: "off" };

export async function igLookup(username: string, cfg?: Cfg | null): Promise<IgResult> {
  const c = cfg === undefined ? await igConfig() : cfg;
  if (!c) return { status: "off" };
  const u = username.trim().replace(/^@/, "");
  if (!/^[A-Za-z0-9._]{1,30}$/.test(u)) return { status: "not_found" };
  const url = `https://graph.facebook.com/${encodeURIComponent(c.igId)}?fields=${encodeURIComponent(`business_discovery.username(${u}){username,name,followers_count}`)}&access_token=${encodeURIComponent(c.token)}`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const j = (await r.json()) as { business_discovery?: { username: string; name?: string; followers_count?: number }; error?: { code?: number; message?: string } };
    if (j.business_discovery) return { status: "found", username: j.business_discovery.username, name: j.business_discovery.name ?? j.business_discovery.username, followers: j.business_discovery.followers_count ?? null };
    // 190 = the access token expired or was revoked; 10/200 = missing permission. Anything else about the
    // looked-up username means "no business/creator account by that name".
    const code = j.error?.code;
    if (code === 190 || code === 10 || code === 200 || code === 102) return { status: "auth", message: j.error?.message ?? "Instagram connection needs renewing." };
    if (code === 4 || code === 17 || code === 32 || code === 613) return { status: "error", message: "Instagram says slow down (rate limit). Try again in an hour." };
    return { status: "not_found" };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : "Couldn't reach Instagram." };
  }
}

/** Daily: confirm sellers' Instagram links that Instagram itself recognises (business/creator accounts). */
export async function confirmInstagramLinks(limit = 40) {
  const cfg = await igConfig();
  if (!cfg) return { off: true };
  const { readSocials } = await import("./socials");
  const links = await db.link.findMany({ where: { status: "active", user: { suspendedAt: null } }, select: { id: true, socials: true, instagram: true, tiktok: true }, take: 500 });
  let checked = 0, confirmed = 0, authProblem = "";
  for (const l of links) {
    const ig = readSocials(l.socials, { instagram: l.instagram ?? undefined, tiktok: l.tiktok ?? undefined }).filter((s) => s.p === "instagram");
    if (!ig.length) continue;
    const key = `socialok:${l.id}`;
    const row = await db.setting.findUnique({ where: { key } });
    let list: string[] = [];
    try { list = row ? JSON.parse(row.value) : []; } catch {}
    for (const s of ig) {
      if (list.includes(`instagram:${s.h}`) || checked >= limit) continue;
      checked++;
      const r = await igLookup(s.h, cfg);
      if (r.status === "auth") { authProblem = r.message; break; }
      if (r.status === "found") { list = [...list, `instagram:${s.h}`].slice(-20); confirmed++; }
    }
    if (authProblem) break;
    await db.setting.upsert({ where: { key }, create: { key, value: JSON.stringify(list) }, update: { value: JSON.stringify(list) } });
  }
  if (authProblem) { const { log } = await import("./syslog"); log("social", "error", "Instagram connection needs renewing (Admin → Social checks)", { reason: authProblem.slice(0, 200) }); }
  return { checked, confirmed, authProblem: authProblem || undefined };
}
