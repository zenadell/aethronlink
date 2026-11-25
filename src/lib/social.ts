import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { decrypt, encrypt } from "./ai-keys";
import { errInfo, log } from "./syslog";

/**
 * Knotfy posting to its OWN social accounts. The founder pastes each platform's app keys in
 * Admin → Marketing, presses Connect, signs in on the platform's own page and presses Allow; the
 * platform hands back a posting pass that is stored encrypted here. Nothing about sellers is touched.
 *
 * Meta covers the Facebook Page and the Instagram Business account linked to it. Threads has its own
 * sign-in (same Meta app, its own Threads app ID). X posts with an image. LinkedIn posts on the founder's
 * profile (a company page needs LinkedIn's Community Management approval). TikTok sends the photo post
 * to the TikTok app's inbox as a draft until TikTok audits the app.
 */

export const SOCIALS = ["meta", "threads", "x", "linkedin", "tiktok"] as const;
export type Social = (typeof SOCIALS)[number];
export const isSocial = (v: string): v is Social => (SOCIALS as readonly string[]).includes(v);

export const SOCIAL_INFO: Record<Social, { name: string; covers: string; idLabel: string; secretLabel: string; where: string; steps: string[]; onConnect: string }> = {
  meta: {
    name: "Facebook + Instagram", covers: "Posts to the Knotfy Facebook Page and the Instagram account linked to it.", idLabel: "App ID", secretLabel: "App secret", where: "developers.facebook.com → your app → App settings → Basic",
    steps: [
      "Make sure the Knotfy Facebook Page exists, and in the Instagram app switch @knotfy.ai to a Business account and link it to that Page (Instagram → Settings → Account type and tools).",
      "Open developers.facebook.com, log in with your Facebook, then My Apps → Create app. Choose “Other”, then “Business”, and name it “Knotfy Publisher”.",
      "In the app, add the use cases “Manage everything on your Page” and “Manage messaging & content on Instagram”.",
      "Go to Facebook Login for Business → Settings and paste the callback address below into “Valid OAuth Redirect URIs”. Save.",
      "Go to App settings → Basic: copy the App ID and App secret (press Show) into the boxes below, then Save keys.",
    ],
    onConnect: "Facebook opens: continue as yourself, tick the Knotfy Page and the Instagram account, keep every permission switched on, then press Save / Allow.",
  },
  threads: {
    name: "Threads", covers: "Posts to the Knotfy Threads account.", idLabel: "Threads app ID", secretLabel: "Threads app secret", where: "developers.facebook.com → your app → Use cases → Threads → Settings",
    steps: [
      "Make sure the Knotfy Threads account exists (it opens from the Instagram app with one tap).",
      "In the same “Knotfy Publisher” app on developers.facebook.com, add the use case “Access the Threads API”.",
      "Under that use case → Permissions, add threads_basic and threads_content_publish.",
      "Under Settings, paste the callback address below into “Redirect callback URLs”, then copy the Threads app ID and Threads app secret into the boxes below.",
      "Under App roles → Roles, add the Knotfy Threads account as a Threads tester, then accept the invite in Threads (Settings → Account → Website permissions → Invites).",
    ],
    onConnect: "Threads opens: log in with the Knotfy Instagram account and press Allow.",
  },
  x: {
    name: "X", covers: "Posts to @Knotfy with the image.", idLabel: "Client ID", secretLabel: "Client secret", where: "developer.x.com → your app → Keys and tokens → OAuth 2.0",
    steps: [
      "Open developer.x.com and sign in as @Knotfy. Choose the free option if offered (if it asks for payment, stop and tell us).",
      "For the use-case box, paste: “Knotfy posts its own daily marketing updates (one post a day) to its own account from its admin dashboard. No data is collected from other users.”",
      "Open your app → User authentication settings → Set up. App permissions: Read and write. Type of app: Web App.",
      "Paste the callback address below into “Callback URI / Redirect URL”, and https://knotfy.com as the website. Save.",
      "Copy the OAuth 2.0 Client ID and Client secret it shows into the boxes below, then Save keys.",
    ],
    onConnect: "X opens: make sure you're signed in as @Knotfy, then press Authorize app.",
  },
  linkedin: {
    name: "LinkedIn", covers: "Posts on your LinkedIn profile (the company page comes after LinkedIn's approval).", idLabel: "Client ID", secretLabel: "Primary client secret", where: "linkedin.com/developers → your app → Auth",
    steps: [
      "Create the Knotfy company page first: linkedin.com/company/setup/new.",
      "Open linkedin.com/developers → Create app. Name it “Knotfy”, pick the Knotfy page, add the logo, and create it.",
      "In the app's Settings, press Verify and open the link as the page admin (you).",
      "In Products, request “Sign In with LinkedIn using OpenID Connect” and “Share on LinkedIn” (both are instant).",
      "In Auth, paste the callback address below under “Authorized redirect URLs”, then copy the Client ID and Primary client secret into the boxes below.",
    ],
    onConnect: "LinkedIn opens: sign in and press Allow.",
  },
  tiktok: {
    name: "TikTok", covers: "Sends the photo post to your TikTok inbox as a draft; you add a sound and post it.", idLabel: "Client key", secretLabel: "Client secret", where: "developers.tiktok.com → your app → App details",
    steps: [
      "Open developers.tiktok.com, log in, then Manage apps → Connect an app. Name it “Knotfy”.",
      "Fill in the app details: website https://knotfy.com, terms https://knotfy.com/terms, privacy https://knotfy.com/privacy.",
      "Add the products “Login Kit” and “Content Posting API”. In Login Kit, paste the callback address below as the Redirect URI.",
      "Under URL properties, verify the domain knotfy.com (TikTok gives a code to add; send it to us and we'll add it).",
      "Copy the Client key and Client secret into the boxes below, then Save keys. Until TikTok reviews the app, posts arrive as drafts in your TikTok inbox.",
    ],
    onConnect: "TikTok opens: log in to the Knotfy TikTok account and press Authorize.",
  },
};

/** Which marketing caption each platform uses. */
const CAPTION: Record<Social, string[]> = { meta: ["facebook", "instagram"], threads: ["threads"], x: ["x"], linkedin: ["linkedin"], tiktok: ["tiktok"] };
export const PLATFORMS_OF: Record<Social, string[]> = CAPTION;

const GRAPH = "https://graph.facebook.com/v23.0";
const THREADS = "https://graph.threads.net/v1.0";
const LI_VERSION = "202510"; // LinkedIn API version (YYYYMM); LinkedIn keeps each for about a year.

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || "https://knotfy.com").replace(/\/$/, "");
export const callbackUrl = (p: Social) => `${appUrl()}/api/social/${p}/callback`;

type Row = NonNullable<Awaited<ReturnType<typeof db.socialConnection.findUnique>>>;
const dec = (s: string) => (s ? decrypt(s) : "");
const extraOf = (r: Row) => { try { return JSON.parse(r.extra || "{}") as Record<string, string>; } catch { return {}; } };

async function json(res: Response) {
  const text = await res.text();
  let body: unknown = text;
  try { body = JSON.parse(text); } catch { /* not JSON */ }
  if (!res.ok) {
    const b = body as { error?: { message?: string } | string; error_description?: string; message?: string; detail?: string; title?: string };
    const msg = typeof b === "string" ? b : (typeof b.error === "object" ? b.error?.message : b.error_description || b.error) || b.detail || b.message || b.title || res.statusText;
    throw new Error(`${res.status}: ${String(msg).slice(0, 300)}`);
  }
  return body as Record<string, unknown>;
}
const form = (o: Record<string, string>) => new URLSearchParams(o);

/* ── Signing in ── */

/** The platform's sign-in page. PKCE (X) keeps a verifier in the returned state. */
export function authUrl(p: Social, clientId: string) {
  const state = randomBytes(16).toString("hex");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const redirect = callbackUrl(p);
  const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
  const url = {
    meta: `https://www.facebook.com/v23.0/dialog/oauth?${q({ client_id: clientId, redirect_uri: redirect, state, scope: "pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish,business_management" })}`,
    threads: `https://threads.net/oauth/authorize?${q({ client_id: clientId, redirect_uri: redirect, state, response_type: "code", scope: "threads_basic,threads_content_publish" })}`,
    x: `https://x.com/i/oauth2/authorize?${q({ response_type: "code", client_id: clientId, redirect_uri: redirect, state, scope: "tweet.read tweet.write users.read media.write offline.access", code_challenge: challenge, code_challenge_method: "S256" })}`,
    linkedin: `https://www.linkedin.com/oauth/v2/authorization?${q({ response_type: "code", client_id: clientId, redirect_uri: redirect, state, scope: "openid profile w_member_social" })}`,
    tiktok: `https://www.tiktok.com/v2/auth/authorize/?${q({ client_key: clientId, response_type: "code", redirect_uri: redirect, state, scope: "user.info.basic,video.upload" })}`,
  }[p];
  return { url, state, verifier };
}

/** After "Allow": swap the code for a posting pass and find the account it posts as. */
export async function finishConnect(p: Social, code: string, verifier: string) {
  const r = await db.socialConnection.findUnique({ where: { platform: p } });
  if (!r?.clientId || !r.clientSecret) throw new Error("Save the app keys first.");
  const id = r.clientId, secret = dec(r.clientSecret), redirect = callbackUrl(p);
  let data: { accessToken: string; refreshToken?: string; expiresAt?: Date | null; accountId: string; accountName: string; extra?: Record<string, string> };

  if (p === "meta") {
    const short = await json(await fetch(`${GRAPH}/oauth/access_token?${form({ client_id: id, client_secret: secret, redirect_uri: redirect, code })}`));
    const long = await json(await fetch(`${GRAPH}/oauth/access_token?${form({ grant_type: "fb_exchange_token", client_id: id, client_secret: secret, fb_exchange_token: String(short.access_token) })}`));
    const pages = await json(await fetch(`${GRAPH}/me/accounts?${form({ fields: "id,name,access_token,instagram_business_account{id,username}", access_token: String(long.access_token) })}`));
    const list = (pages.data as { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username: string } }[]) ?? [];
    const page = list.find((x) => /knotfy/i.test(x.name)) ?? list[0];
    if (!page) throw new Error("No Facebook Page came back. Create the Knotfy Page, then tick it when Facebook asks which Pages to allow.");
    // A Page pass made from a long-lived sign-in doesn't expire.
    data = { accessToken: page.access_token, expiresAt: null, accountId: page.id, accountName: page.instagram_business_account ? `${page.name} · @${page.instagram_business_account.username}` : `${page.name} (no Instagram linked yet)`, extra: { igId: page.instagram_business_account?.id ?? "", igName: page.instagram_business_account?.username ?? "" } };
  } else if (p === "threads") {
    const short = await json(await fetch("https://graph.threads.net/oauth/access_token", { method: "POST", body: form({ client_id: id, client_secret: secret, grant_type: "authorization_code", redirect_uri: redirect, code }) }));
    const long = await json(await fetch(`https://graph.threads.net/access_token?${form({ grant_type: "th_exchange_token", client_secret: secret, access_token: String(short.access_token) })}`));
    const me = await json(await fetch(`${THREADS}/me?${form({ fields: "id,username", access_token: String(long.access_token) })}`));
    data = { accessToken: String(long.access_token), expiresAt: new Date(Date.now() + Number(long.expires_in ?? 5_184_000) * 1000), accountId: String(me.id), accountName: `@${me.username}` };
  } else if (p === "x") {
    const t = await json(await fetch("https://api.x.com/2/oauth2/token", { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body: form({ grant_type: "authorization_code", code, redirect_uri: redirect, code_verifier: verifier, client_id: id }) }));
    const me = await json(await fetch("https://api.x.com/2/users/me", { headers: { Authorization: `Bearer ${t.access_token}` } }));
    const u = me.data as { id: string; username: string };
    data = { accessToken: String(t.access_token), refreshToken: String(t.refresh_token ?? ""), expiresAt: new Date(Date.now() + Number(t.expires_in ?? 7200) * 1000), accountId: u.id, accountName: `@${u.username}` };
  } else if (p === "linkedin") {
    const t = await json(await fetch("https://www.linkedin.com/oauth/v2/accessToken", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ grant_type: "authorization_code", code, redirect_uri: redirect, client_id: id, client_secret: secret }) }));
    const me = await json(await fetch("https://api.linkedin.com/v2/userinfo", { headers: { Authorization: `Bearer ${t.access_token}` } }));
    data = { accessToken: String(t.access_token), refreshToken: String(t.refresh_token ?? ""), expiresAt: new Date(Date.now() + Number(t.expires_in ?? 5_184_000) * 1000), accountId: String(me.sub), accountName: String(me.name ?? "Your profile") };
  } else {
    const t = await json(await fetch("https://open.tiktokapis.com/v2/oauth/token/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ client_key: id, client_secret: secret, code, grant_type: "authorization_code", redirect_uri: redirect }) }));
    const me = await json(await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name", { headers: { Authorization: `Bearer ${t.access_token}` } }));
    const u = (me.data as { user?: { open_id: string; display_name: string } })?.user;
    data = { accessToken: String(t.access_token), refreshToken: String(t.refresh_token ?? ""), expiresAt: new Date(Date.now() + Number(t.expires_in ?? 86400) * 1000), accountId: u?.open_id ?? String(t.open_id ?? ""), accountName: u?.display_name ?? "TikTok account" };
  }

  await db.socialConnection.update({ where: { platform: p }, data: {
    accessToken: encrypt(data.accessToken), refreshToken: data.refreshToken ? encrypt(data.refreshToken) : "", expiresAt: data.expiresAt ?? null,
    accountId: data.accountId, accountName: data.accountName.slice(0, 120), extra: JSON.stringify(data.extra ?? {}), status: "connected", lastError: "", connectedAt: new Date(),
  } });
  log("social", "info", `${SOCIAL_INFO[p].name} connected`, { account: data.accountName });
  return data.accountName;
}

/** A fresh pass: X and TikTok refresh with their refresh token, Threads extends its 60-day pass. */
async function freshToken(r: Row): Promise<string> {
  const token = dec(r.accessToken);
  const soon = r.expiresAt && r.expiresAt.getTime() - Date.now() < 10 * 6e4;
  const threadsAging = r.platform === "threads" && r.expiresAt && r.expiresAt.getTime() - Date.now() < 20 * 864e5;
  if (!soon && !threadsAging) return token;
  const id = r.clientId, secret = dec(r.clientSecret), refresh = dec(r.refreshToken);
  let t: Record<string, unknown> | null = null;
  if (r.platform === "x" && refresh) t = await json(await fetch("https://api.x.com/2/oauth2/token", { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body: form({ grant_type: "refresh_token", refresh_token: refresh, client_id: id }) }));
  else if (r.platform === "tiktok" && refresh) t = await json(await fetch("https://open.tiktokapis.com/v2/oauth/token/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ client_key: id, client_secret: secret, grant_type: "refresh_token", refresh_token: refresh }) }));
  else if (r.platform === "threads") t = await json(await fetch(`https://graph.threads.net/refresh_access_token?${form({ grant_type: "th_refresh_token", access_token: token })}`));
  else if (r.platform === "linkedin" && refresh) t = await json(await fetch("https://www.linkedin.com/oauth/v2/accessToken", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ grant_type: "refresh_token", refresh_token: refresh, client_id: id, client_secret: secret }) }));
  if (!t) {
    if (soon) { await db.socialConnection.update({ where: { platform: r.platform }, data: { status: "expired", lastError: "The posting pass ran out. Press Connect again." } }); throw new Error("The posting pass ran out. Press Connect again in Admin → Marketing."); }
    return token;
  }
  await db.socialConnection.update({ where: { platform: r.platform }, data: {
    accessToken: encrypt(String(t.access_token)), ...(t.refresh_token ? { refreshToken: encrypt(String(t.refresh_token)) } : {}),
    expiresAt: new Date(Date.now() + Number(t.expires_in ?? 3600) * 1000),
  } });
  return String(t.access_token);
}

/* ── Publishing ── */

export type PostInput = { imageUrl: string; image: Buffer; captions: Record<string, string> };
export type PlatformResult = { ok: boolean; url?: string; error?: string; at: string };

async function publishOne(r: Row, post: PostInput): Promise<Record<string, PlatformResult>> {
  const at = new Date().toISOString();
  const token = await freshToken(r);
  const cap = (k: string) => post.captions[k] ?? "";
  const out: Record<string, PlatformResult> = {};

  if (r.platform === "meta") {
    const ex = extraOf(r);
    try {
      const fb = await json(await fetch(`${GRAPH}/${r.accountId}/photos`, { method: "POST", body: form({ url: post.imageUrl, message: cap("facebook"), access_token: token }) }));
      out.facebook = { ok: true, url: `https://www.facebook.com/${String(fb.post_id ?? fb.id)}`, at };
    } catch (e) { out.facebook = { ok: false, error: (e as Error).message, at }; }
    if (ex.igId) {
      try {
        const c = await json(await fetch(`${GRAPH}/${ex.igId}/media`, { method: "POST", body: form({ image_url: post.imageUrl, caption: cap("instagram"), access_token: token }) }));
        // Instagram needs a moment to fetch the picture before it can be published.
        let pub: Record<string, unknown> | null = null;
        for (let i = 0; i < 6 && !pub; i++) {
          await new Promise((ok) => setTimeout(ok, i ? 5000 : 3000));
          pub = await json(await fetch(`${GRAPH}/${ex.igId}/media_publish`, { method: "POST", body: form({ creation_id: String(c.id), access_token: token }) })).catch((e) => { if (i === 5) throw e; return null; });
        }
        const link = await json(await fetch(`${GRAPH}/${String(pub!.id)}?${form({ fields: "permalink", access_token: token })}`)).catch(() => ({}) as Record<string, unknown>);
        out.instagram = { ok: true, url: String(link.permalink ?? ""), at };
      } catch (e) { out.instagram = { ok: false, error: (e as Error).message, at }; }
    } else out.instagram = { ok: false, error: "No Instagram Business account is linked to the Facebook Page.", at };
  } else if (r.platform === "threads") {
    const c = await json(await fetch(`${THREADS}/${r.accountId}/threads`, { method: "POST", body: form({ media_type: "IMAGE", image_url: post.imageUrl, text: cap("threads").slice(0, 500), access_token: token }) }));
    await new Promise((ok) => setTimeout(ok, 8000)); // Threads asks for a short wait before publishing
    const pub = await json(await fetch(`${THREADS}/${r.accountId}/threads_publish`, { method: "POST", body: form({ creation_id: String(c.id), access_token: token }) }));
    const link = await json(await fetch(`${THREADS}/${String(pub.id)}?${form({ fields: "permalink", access_token: token })}`)).catch(() => ({}) as Record<string, unknown>);
    out.threads = { ok: true, url: String(link.permalink ?? ""), at };
  } else if (r.platform === "x") {
    const fd = new FormData();
    fd.set("media", new Blob([new Uint8Array(post.image)], { type: "image/jpeg" }), "post.jpg");
    fd.set("media_category", "tweet_image");
    const m = await json(await fetch("https://api.x.com/2/media/upload", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd }));
    const mediaId = String((m.data as { id?: string })?.id ?? m.media_id_string ?? m.id);
    const t = await json(await fetch("https://api.x.com/2/tweets", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ text: cap("x").slice(0, 280), media: { media_ids: [mediaId] } }) }));
    out.x = { ok: true, url: `https://x.com/i/status/${(t.data as { id: string }).id}`, at };
  } else if (r.platform === "linkedin") {
    const h = { Authorization: `Bearer ${token}`, "LinkedIn-Version": LI_VERSION, "X-Restli-Protocol-Version": "2.0.0", "Content-Type": "application/json" };
    const owner = `urn:li:person:${r.accountId}`;
    const init = await json(await fetch("https://api.linkedin.com/rest/images?action=initializeUpload", { method: "POST", headers: h, body: JSON.stringify({ initializeUploadRequest: { owner } }) }));
    const v = init.value as { uploadUrl: string; image: string };
    const up = await fetch(v.uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${token}` }, body: new Uint8Array(post.image) });
    if (!up.ok) throw new Error(`Image upload failed (${up.status})`);
    const res = await fetch("https://api.linkedin.com/rest/posts", { method: "POST", headers: h, body: JSON.stringify({ author: owner, commentary: cap("linkedin").replace(/[(){}[\]<>@|~_*#]/g, (c) => `\\${c}`), visibility: "PUBLIC", distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] }, content: { media: { id: v.image } }, lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false }) });
    if (!res.ok) await json(res);
    const urn = res.headers.get("x-restli-id") ?? "";
    out.linkedin = { ok: true, url: urn ? `https://www.linkedin.com/feed/update/${urn}` : "", at };
  } else {
    // Until TikTok audits the app, posts can only go to the creator's inbox as drafts (MEDIA_UPLOAD).
    await json(await fetch("https://open.tiktokapis.com/v2/post/publish/content/init/", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify({
      post_info: { title: cap("tiktok").split("\n")[0].slice(0, 90), description: cap("tiktok").slice(0, 2000) },
      source_info: { source: "PULL_FROM_URL", photo_cover_index: 0, photo_images: [post.imageUrl] },
      post_mode: "MEDIA_UPLOAD", media_type: "PHOTO",
    }) }));
    out.tiktok = { ok: true, url: "", error: "Sent to your TikTok inbox: open TikTok, add a sound and post.", at };
  }
  return out;
}

/** Publishes to the given platforms that are connected. Never throws; every result is logged. */
export async function publish(post: PostInput, only: Social[]) {
  const rows = await db.socialConnection.findMany({ where: { platform: { in: only }, status: "connected" } });
  const results: Record<string, PlatformResult> = {};
  for (const r of rows) {
    try {
      Object.assign(results, await publishOne(r, post));
    } catch (e) {
      const msg = (e as Error).message.slice(0, 300);
      for (const k of CAPTION[r.platform as Social]) results[k] = { ok: false, error: msg, at: new Date().toISOString() };
      if (/^(401|403)\b/.test(msg)) await db.socialConnection.update({ where: { platform: r.platform }, data: { status: "expired", lastError: msg } }).catch(() => null);
      log("social", "error", `${SOCIAL_INFO[r.platform as Social].name}: post failed`, { error: errInfo(e) });
    }
  }
  for (const [k, v] of Object.entries(results)) if (v.ok) log("social", "info", `posted on ${k}`, { url: v.url ?? "" });
  return results;
}
