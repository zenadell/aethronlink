"use server";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { lagosDay, LAYOUTS, PLATFORMS, writePost, type PostCaptions, type PostCopy } from "@/lib/marketing/writer";

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const done = () => revalidatePath("/admin/marketing");

/** A new post now: about the founder's note, or about a screenshot of the app. */
export async function createPost(fd: FormData): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const note = String(fd.get("note") ?? "").trim().slice(0, 400);
  const raw = String(fd.get("screenshot") ?? "");
  let shot: Buffer | null = null;
  if (raw) {
    const m = raw.match(DATA_URL);
    if (!m) return { ok: false, error: "The screenshot must be a JPEG, PNG or WebP picture." };
    shot = await sharp(Buffer.from(m[2], "base64")).rotate().resize({ width: 1000, withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  }
  const p = await writePost({ note, screenshot: shot ? `data:image/jpeg;base64,${shot.toString("base64")}` : null });
  if (!p) return { ok: false, error: "The AI couldn't write a post just now. Try again in a moment." };
  const row = await db.marketingPost.create({
    data: { day: lagosDay(), source: shot ? "screenshot" : "manual", note, topic: p.topic.slice(0, 80), layout: p.layout, copy: JSON.stringify(p.copy), captions: JSON.stringify(p.captions), ...(shot ? { screenshot: new Uint8Array(shot) } : {}) },
    select: { id: true },
  });
  await audit(admin.id, "marketing.create", row.id, p.topic);
  done();
  return { ok: true, id: row.id };
}

/** Writes the post again (same note and screenshot), keeping its day. */
export async function rewritePost(id: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const row = await db.marketingPost.findUnique({ where: { id }, select: { note: true, screenshot: true, playDay: true } });
  if (!row) return { ok: false, error: "Post not found." };
  const { playFor } = await import("@/lib/marketing/playbook");
  const p = await writePost({ note: row.note, screenshot: row.screenshot ? `data:image/jpeg;base64,${Buffer.from(row.screenshot).toString("base64")}` : null, ...(row.playDay ? { play: { n: row.playDay, day: playFor(row.playDay) } } : {}) });
  if (!p) return { ok: false, error: "The AI couldn't write a post just now. Try again in a moment." };
  await db.marketingPost.update({ where: { id }, data: { topic: p.topic.slice(0, 80), layout: p.layout, copy: JSON.stringify(p.copy), captions: JSON.stringify(p.captions), postedTo: "", status: "draft" } });
  done();
  return { ok: true };
}

/** The founder's own edits to the image words, layout or captions. */
export async function savePost(id: string, input: { layout: string; copy: PostCopy; captions: Partial<PostCaptions> }) {
  await requireAdmin();
  const layout = (LAYOUTS as readonly string[]).includes(input.layout) ? input.layout : "statement";
  const c = input.copy;
  const copy = { kicker: c.kicker.slice(0, 40), headline: c.headline.slice(0, 90), sub: c.sub.slice(0, 200), cta: c.cta.slice(0, 30), points: c.points.slice(0, 3).map((x) => x.slice(0, 60)), stat: c.stat.slice(0, 16) };
  const captions = Object.fromEntries(PLATFORMS.map((k) => [k, String(input.captions[k] ?? "").slice(0, 3000)]));
  await db.marketingPost.update({ where: { id }, data: { layout, copy: JSON.stringify(copy), captions: JSON.stringify(captions) } });
  done();
  return { ok: true };
}

/** Ticks a platform as posted (or unticks it). The post counts as posted once any platform is ticked. */
export async function togglePosted(id: string, platform: string) {
  await requireAdmin();
  if (!(PLATFORMS as readonly string[]).includes(platform)) return;
  const row = await db.marketingPost.findUnique({ where: { id }, select: { postedTo: true } });
  if (!row) return;
  const set = new Set(row.postedTo.split(",").filter(Boolean));
  if (set.has(platform)) set.delete(platform); else set.add(platform);
  await db.marketingPost.update({ where: { id }, data: { postedTo: [...set].join(","), status: set.size ? "posted" : "draft" } });
  done();
}

export async function setPostStatus(id: string, status: "draft" | "approved" | "skipped") {
  await requireAdmin();
  await db.marketingPost.update({ where: { id }, data: { status } });
  done();
}

export async function deletePost(id: string) {
  const admin = await requireAdmin();
  await db.marketingPost.delete({ where: { id } }).catch(() => null);
  await audit(admin.id, "marketing.delete", id);
  done();
}

/* ── Launch script: designer posters wait for the founder's OK (the image engine costs money) ── */

/** Approve a designer poster: the engine remakes the chosen library design for Knotfy, in the background. */
export async function approveDesign(id: string, templateId: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const row = await db.marketingPost.findUnique({ where: { id }, select: { copy: true, choices: true, design: true } });
  if (!row) return { ok: false, error: "Post not found." };
  if (!row.choices.split(",").includes(templateId)) return { ok: false, error: "Pick one of the 3 designs." };
  if (row.design === "working") return { ok: false, error: "It's already being designed." };
  const { premiumOn } = await import("@/lib/posters/premium");
  if (!(await premiumOn())) return { ok: false, error: "The image engine isn't switched on (Admin → AI keys)." };
  await db.marketingPost.update({ where: { id }, data: { design: "working", templateId, designError: "" } });
  await audit(admin.id, "marketing.design", id, templateId);
  const c = JSON.parse(row.copy || "{}") as Partial<PostCopy>;
  const note = `Main message (the headline): "${c.headline ?? ""}". Supporting line: "${c.sub ?? ""}". Small label above: "${c.kicker ?? ""}". Button: "${c.cta ?? "Start free"}". Use these words, not the template's.`;
  const { after } = await import("next/server");
  const { withJob, log, errInfo } = await import("@/lib/syslog");
  after(() => withJob(id, async () => {
    try {
      const { knotfyShowcase } = await import("@/lib/posters/premium");
      const r = await knotfyShowcase({ userId: admin.id, templateId, note, painter: "gpt-image-2.6-sunburst" });
      await db.marketingPost.update({ where: { id }, data: r.ok ? { design: "ready", designImageId: r.imageId, designCost: r.costUsd } : { design: "failed", designError: r.error } });
    } catch (e) {
      log("marketing", "error", "designer poster crashed", { error: errInfo(e) });
      await db.marketingPost.update({ where: { id }, data: { design: "failed", designError: "The engine couldn't finish. Try again, or use the Signature design." } }).catch(() => null);
    }
  }));
  done();
  return { ok: true };
}

/** Skip the paid poster: the post uses Knotfy's own Signature design. */
export async function chooseSignature(id: string) {
  const admin = await requireAdmin();
  await db.marketingPost.update({ where: { id }, data: { design: "declined", designError: "" } });
  await audit(admin.id, "marketing.signature", id);
  done();
}

/** Start the 60-day script again from day 1 (today). */
export async function restartLaunchScript() {
  const admin = await requireAdmin();
  const { restartScript } = await import("@/lib/marketing/writer");
  await restartScript();
  await audit(admin.id, "marketing.restart");
  done();
}

/* ── Connected accounts: app keys, posting mode, post now ── */

/** Saves a platform's app keys (the secret encrypted). An empty secret keeps the one already saved. */
export async function saveSocialKeys(platform: string, clientId: string, clientSecret: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const { isSocial } = await import("@/lib/social");
  if (!isSocial(platform)) return { ok: false, error: "Unknown platform." };
  const id = clientId.trim(), secret = clientSecret.trim();
  if (!id) return { ok: false, error: "Paste the app ID first." };
  if (/\s/.test(id) || /\s/.test(secret) || id.length > 200 || secret.length > 300) return { ok: false, error: "That doesn't look like a key. Copy it again without spaces." };
  const existing = await db.socialConnection.findUnique({ where: { platform }, select: { clientSecret: true, clientId: true } });
  if (!secret && !existing?.clientSecret) return { ok: false, error: "Paste the app secret too." };
  const { encrypt } = await import("@/lib/ai-keys");
  // New keys for a different app: the old connection belongs to the old app, so it has to be made again.
  const changed = !!existing && existing.clientId !== id;
  const data = { clientId: id, ...(secret ? { clientSecret: encrypt(secret) } : {}), ...(changed ? { accessToken: "", refreshToken: "", status: "keys", accountName: "", accountId: "", connectedAt: null } : {}) };
  await db.socialConnection.upsert({ where: { platform }, update: data, create: { platform, clientId: id, clientSecret: encrypt(secret), status: "keys" } });
  await audit(admin.id, "social.keys", platform);
  done();
  return { ok: true };
}

export async function disconnectSocial(platform: string) {
  const admin = await requireAdmin();
  await db.socialConnection.update({ where: { platform }, data: { accessToken: "", refreshToken: "", expiresAt: null, accountName: "", accountId: "", extra: "{}", status: "keys", lastError: "", connectedAt: null } }).catch(() => null);
  await audit(admin.id, "social.disconnect", platform);
  done();
}

export async function setSocialMode(mode: "ask" | "auto") {
  const admin = await requireAdmin();
  const { setPostMode } = await import("@/lib/marketing/autopost");
  await setPostMode(mode === "auto" ? "auto" : "ask");
  await audit(admin.id, "social.mode", null, mode);
  done();
}

/** Posts this post now to every connected account it hasn't gone out on yet. */
export async function postNow(id: string): Promise<{ ok: boolean; error?: string; summary?: string }> {
  const admin = await requireAdmin();
  const row = await db.marketingPost.findUnique({ where: { id }, select: { design: true } });
  if (!row) return { ok: false, error: "Post not found." };
  if (row.design === "working") return { ok: false, error: "The designer poster is still being made. Post when it's ready." };
  const connected = (await db.socialConnection.findMany({ where: { status: "connected" }, select: { platform: true } })).map((r) => r.platform);
  if (!connected.length) return { ok: false, error: "No accounts are connected yet (Connected accounts, above)." };
  const { postToSocials } = await import("@/lib/marketing/autopost");
  const r = await postToSocials(id, connected as never);
  await audit(admin.id, "marketing.postNow", id);
  done();
  if ("error" in r && r.error) return { ok: false, error: r.error };
  const res = Object.entries(r.results ?? {});
  const bad = res.filter(([, v]) => !v.ok);
  return { ok: bad.length === 0, summary: res.map(([k, v]) => `${k}: ${v.ok ? "posted" : v.error}`).join(" · ") || "Already posted everywhere connected.", ...(bad.length ? { error: bad.map(([k, v]) => `${k}: ${v.error}`).join(" · ") } : {}) };
}
