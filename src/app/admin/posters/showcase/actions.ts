"use server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import * as z from "zod/v4";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { askJSON } from "@/lib/ai";
import { renderPost } from "@/lib/marketing/image";
import { errInfo, log, step, withJob } from "@/lib/syslog";

const Words = z.object({
  kicker: z.string().describe("2-3 words above the headline, e.g. 'FREE 7 DAYS'"),
  headline: z.string().describe("The big words, max 6 words"),
  cta: z.string().describe("Button, max 3 words, e.g. 'Start free'"),
});

/** The Starter side: the same message as a Signature poster (our renderer, Knotfy's own look). */
async function starterVersion(note: string) {
  const w = await askJSON(Words, "You write the words for a Knotfy ad (Knotfy: the WhatsApp selling platform). Short, confident, no emojis, no invented numbers.", `What the ad should say: ${note.trim() || "Sell more on WhatsApp: one link with your products, every social and a WhatsApp order button. 7 days free."}`, { effort: "low", maxTokens: 400, name: "showcase_words" });
  const shot = `data:image/jpeg;base64,${(await readFile(path.join(process.cwd(), "public/upsell/knotfy-home-phone.jpg"))).toString("base64")}`;
  const png = await renderPost({ layout: "phone", accent: "emerald", type: "bold", pattern: "none", photos: [shot], copy: { kicker: w?.kicker ?? "Free 7 days", headline: w?.headline ?? "Sell more on WhatsApp", sub: "", cta: w?.cta ?? "Start free", points: [], stat: "" } });
  return new Uint8Array(await png.arrayBuffer());
}

/**
 * Starts a Pro (full engine) + Starter (Signature) pair in the background and returns at once, so the
 * page never waits on one long request (Vercel cuts those off). The page polls showcaseStatus().
 */
export async function startShowcase(input: { templateId: string; note: string; painter: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const painter = input.painter === "gemini-3.1-flash-lite-image" ? "gemini-3.1-flash-lite-image" : "gpt-image-2.6-sunburst";
  const note = String(input.note ?? "").slice(0, 500);
  const templateId = String(input.templateId);
  const row = await db.showcase.create({ data: { templateId, note, painter, status: "working" }, select: { id: true } });
  // Everything inside is logged under this showcase's id (Admin → Logs).
  after(() => withJob(row.id, async () => {
    try {
      const { knotfyShowcase } = await import("@/lib/posters/premium");
      const pro = await knotfyShowcase({ userId: admin.id, templateId, note, painter });
      if (!pro.ok) { await db.showcase.update({ where: { id: row.id }, data: { status: "failed", error: pro.error } }); return; }
      const starter = await step("showcase", "Starter version", async () => db.posterAiImage.create({ data: { userId: admin.id, mime: "image/png", data: await starterVersion(note) }, select: { id: true } }));
      await db.showcase.update({ where: { id: row.id }, data: { status: "ready", proImageId: pro.imageId, starterImageId: starter.id, costUsd: pro.costUsd } });
      log("showcase", "info", "showcase ready", { costUsd: pro.costUsd });
      await audit(admin.id, "showcase.generate", row.id, `${painter} · $${pro.costUsd.toFixed(3)}`);
    } catch (e) {
      log("showcase", "error", "showcase crashed", { error: errInfo(e) });
      await db.showcase.update({ where: { id: row.id }, data: { status: "failed", error: `Couldn't generate this one: ${String((e as Error)?.message ?? e).slice(0, 160)}` } }).catch(() => null);
    }
  }));
  return { ok: true, id: row.id };
}

/** Progress of a background generation. One still "working" after 5½ minutes was cut off by Vercel's time limit. */
export async function showcaseStatus(id: string): Promise<{ status: "working" | "ready" | "failed"; error: string }> {
  await requireAdmin();
  const r = await db.showcase.findUnique({ where: { id }, select: { status: true, error: true, createdAt: true } });
  if (!r) return { status: "failed", error: "That generation wasn't found." };
  if (r.status === "working" && Date.now() - r.createdAt.getTime() > 330_000) {
    const error = "It took longer than Vercel allows and was stopped, usually because Google is busy. Try again in a few minutes.";
    await db.showcase.update({ where: { id }, data: { status: "failed", error } });
    await withJob(id, async () => log("showcase", "error", "stopped by the time limit (no result after 5½ min)"));
    return { status: "failed", error };
  }
  if (r.status === "ready") revalidatePath("/admin/posters/showcase");
  return { status: r.status as "working" | "ready" | "failed", error: r.error };
}

/** Puts this pair in the upgrade pop-up (only one is published at a time). */
export async function publishShowcase(id: string) {
  const admin = await requireAdmin();
  await db.$transaction([db.showcase.updateMany({ where: { published: true }, data: { published: false } }), db.showcase.update({ where: { id }, data: { published: true } })]);
  await audit(admin.id, "showcase.publish", id);
  revalidatePath("/admin/posters/showcase");
  revalidatePath("/dashboard/studio");
}

export async function unpublishShowcase(id: string) {
  await requireAdmin();
  await db.showcase.update({ where: { id }, data: { published: false } });
  revalidatePath("/admin/posters/showcase");
  revalidatePath("/dashboard/studio");
}

/** Removes a saved pair from the list (the images stay stored; nothing on the site changes unless it was published). */
export async function removeShowcase(id: string) {
  const admin = await requireAdmin();
  await db.showcase.deleteMany({ where: { id } });
  await audit(admin.id, "showcase.remove", id);
  revalidatePath("/admin/posters/showcase");
  revalidatePath("/dashboard/studio");
}
