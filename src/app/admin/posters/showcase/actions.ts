"use server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import * as z from "zod/v4";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { askJSON } from "@/lib/ai";
import { renderPost } from "@/lib/marketing/image";

const Words = z.object({
  kicker: z.string().describe("2-3 words above the headline, e.g. 'FREE 7 DAYS'"),
  headline: z.string().describe("The big words, max 6 words"),
  cta: z.string().describe("Button, max 3 words, e.g. 'Start free'"),
});

/** The Starter side: the same message as a Signature poster (our renderer, Knotfy's own look). */
async function starterVersion(note: string) {
  const w = await askJSON(Words, "You write the words for a Knotfy ad (Knotfy: the WhatsApp selling platform). Short, confident, no emojis, no invented numbers.", `What the ad should say: ${note.trim() || "Sell more on WhatsApp, with your own link, page and AI agent. 7 days free."}`, { effort: "low", maxTokens: 400, name: "showcase_words" });
  const shot = `data:image/jpeg;base64,${(await readFile(path.join(process.cwd(), "public/upsell/knotfy-app.jpg"))).toString("base64")}`;
  const png = await renderPost({ layout: "phone", accent: "emerald", type: "bold", pattern: "none", photos: [shot], copy: { kicker: w?.kicker ?? "Free 7 days", headline: w?.headline ?? "Sell more on WhatsApp", sub: "", cta: w?.cta ?? "Start free", points: [], stat: "" } });
  return new Uint8Array(await png.arrayBuffer());
}

/** Generates a Pro (full engine) + Starter (Signature) pair from a library design and saves it. */
export async function generateShowcase(input: { templateId: string; note: string; painter: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  // Never crash the page: any failure comes back as a message on the sheet.
  try { return await generate(admin.id, input); } catch (e) {
    console.error("[showcase] failed", e);
    return { ok: false, error: `Couldn't generate this one: ${String((e as Error)?.message ?? e).slice(0, 160)}` };
  }
}

async function generate(adminId: string, input: { templateId: string; note: string; painter: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const admin = { id: adminId };
  const painter = input.painter === "gemini-3.1-flash-lite-image" ? "gemini-3.1-flash-lite-image" : "gpt-image-2.6-sunburst";
  const note = String(input.note ?? "").slice(0, 500);
  const { knotfyShowcase } = await import("@/lib/posters/premium");
  const pro = await knotfyShowcase({ userId: admin.id, templateId: String(input.templateId), note, painter });
  if (!pro.ok) return pro;
  const starter = await db.posterAiImage.create({ data: { userId: admin.id, mime: "image/png", data: await starterVersion(note) }, select: { id: true } });
  const row = await db.showcase.create({ data: { templateId: String(input.templateId), note, painter, proImageId: pro.imageId, starterImageId: starter.id, costUsd: pro.costUsd }, select: { id: true } });
  await audit(admin.id, "showcase.generate", row.id, `${painter} · $${pro.costUsd.toFixed(3)}`);
  revalidatePath("/admin/posters/showcase");
  return { ok: true, id: row.id };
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
