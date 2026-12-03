/**
 * Does a seller's social account actually exist? Three answers: "ok", "missing" or "unknown".
 * Rule: say "missing" ONLY on a clear signal from the platform (a real "not found"). Blocked, slow,
 * login walls or anything unclear is "unknown", and unknown is never shown to the seller as a problem.
 * Every "missing" is re-checked once a few seconds later before we believe it.
 */
import type { SocialKey } from "./socials";

export type CheckResult = "ok" | "missing" | "unknown";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

async function get(url: string, headers: Record<string, string> = {}) {
  try {
    const r = await fetch(url, { headers: { "user-agent": UA, "accept-language": "en", ...headers }, redirect: "follow", signal: AbortSignal.timeout(7000) });
    const body = (await r.text()).slice(0, 400_000);
    return { status: r.status, url: r.url, body };
  } catch { return null; }
}

async function once(p: SocialKey, h: string): Promise<CheckResult> {
  const lower = h.toLowerCase();
  switch (p) {
    case "instagram":
      // Instagram shows a login wall for real and made-up accounts alike, so it can't be checked from
      // outside. Never guess: the seller confirms it with "Check it opens", or the team in Admin → Social checks.
      return "unknown";
    case "tiktok": {
      // TikTok's official embed service (no login): 200 = the profile exists and is public, 400 = no such
      // public profile (misspelled, deleted, banned or private). Tested on real and made-up accounts.
      const r = await get(`https://www.tiktok.com/oembed?url=${encodeURIComponent(`https://www.tiktok.com/@${h}`)}`);
      if (!r) return "unknown";
      if (r.status === 200 && /Creator Profile/.test(r.body)) return "ok";
      if (r.status === 400) return "missing";
      return "unknown";
    }
    case "youtube": {
      const r = await get(`https://www.youtube.com/@${encodeURIComponent(h)}`);
      if (!r) return "unknown";
      if (r.status === 404) return "missing";
      return r.status === 200 ? "ok" : "unknown";
    }
    case "telegram": {
      const r = await get(`https://t.me/${encodeURIComponent(h)}`);
      if (!r || r.status !== 200) return "unknown";
      if (/class="tgme_page_title"/.test(r.body)) return "ok";
      if (/tgme_page_icon|If you have <strong>Telegram<\/strong>, you can contact/i.test(r.body) && !/tgme_page_title/.test(r.body)) return "missing";
      return "unknown";
    }
    case "website": {
      const url = /^https?:\/\//i.test(h) ? h : `https://${h}`;
      try { new URL(url); } catch { return "missing"; }
      const r = await get(url);
      if (!r) return "unknown"; // could be our network, not their site
      return r.status < 400 || r.status === 401 || r.status === 403 ? "ok" : r.status === 404 || r.status === 410 ? "missing" : "unknown";
    }
    default:
      // X, Facebook, Snapchat, LinkedIn, Threads hide pages from outside checks: never guess.
      return "unknown";
  }
}

export async function checkSocial(p: SocialKey, h: string): Promise<CheckResult> {
  const first = await once(p, h);
  if (first !== "missing") return first;
  await new Promise((r) => setTimeout(r, 2500));
  return (await once(p, h)) === "missing" ? "missing" : "unknown"; // must say "missing" twice
}

/** Spelling rules each platform enforces: catches typos (spaces, symbols, too long) while the seller types. */
export function handleProblem(p: SocialKey, h: string): string | null {
  const v = h.trim().replace(/^@/, "");
  if (!v) return null;
  const rules: Partial<Record<SocialKey, [RegExp, string]>> = {
    instagram: [/^(?!.*\.\.)(?!.*\.$)[A-Za-z0-9._]{1,30}$/, "Instagram usernames use only letters, numbers, dots and underscores (no spaces), up to 30 characters, and can't end with a dot."],
    tiktok: [/^(?!.*\.$)[A-Za-z0-9._]{2,24}$/, "TikTok usernames use only letters, numbers, dots and underscores, 2 to 24 characters."],
    x: [/^[A-Za-z0-9_]{1,15}$/, "X usernames use only letters, numbers and underscores, up to 15 characters."],
    youtube: [/^[A-Za-z0-9._-]{3,30}$/, "YouTube handles are 3 to 30 letters, numbers, dots, dashes or underscores."],
    threads: [/^(?!.*\.$)[A-Za-z0-9._]{1,30}$/, "Threads uses your Instagram username: letters, numbers, dots and underscores."],
    telegram: [/^[A-Za-z][A-Za-z0-9_]{4,31}$/, "Telegram usernames start with a letter and are 5 to 32 letters, numbers or underscores."],
  };
  const r = rules[p];
  return r && !r[0].test(v) ? r[1] : null;
}

/** Platforms we can really check from outside. The rest are confirmed by the seller tapping "Check it opens". */
export const VERIFIABLE: SocialKey[] = ["tiktok", "youtube", "telegram", "website"];

/** Whose account a link opens (TikTok only: its embed service returns the display name), so the team can spot "real, but not theirs". */
export async function socialName(p: SocialKey, h: string): Promise<string | null> {
  if (p !== "tiktok") return null;
  const r = await get(`https://www.tiktok.com/oembed?url=${encodeURIComponent(`https://www.tiktok.com/@${h}`)}`);
  if (!r || r.status !== 200) return null;
  try { return (JSON.parse(r.body) as { author_name?: string }).author_name ?? null; } catch { return null; }
}
