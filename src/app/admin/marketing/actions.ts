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
  const row = await db.marketingPost.findUnique({ where: { id }, select: { note: true, screenshot: true } });
  if (!row) return { ok: false, error: "Post not found." };
  const p = await writePost({ note: row.note, screenshot: row.screenshot ? `data:image/jpeg;base64,${Buffer.from(row.screenshot).toString("base64")}` : null });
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
