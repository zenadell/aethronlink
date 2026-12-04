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
import type { Box, DesignMap, MapItem, Pt } from "@/lib/posters/design-map";
import type { PosterGenerationRecord } from "@/lib/posters/engine/types";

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
      await db.showcase.update({ where: { id: row.id }, data: { status: "ready", proImageId: pro.imageId, generationId: pro.generationId, starterImageId: starter.id, costUsd: pro.costUsd } });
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

/* ── Fix (one area at a time, never the whole poster again) ───────────────── */


export type FixView = {
  id: string; templateId: string; design: string; current: string; width: number; height: number;
  versions: { version: number; image: string; note: string; current: boolean }[];
  map: MapItem[]; mapBy: "ai" | "admin"; fixState: string; canPaint: boolean;
  /** Parts of the old design the painter should have removed but didn't (e.g. its logo). */
  leftovers: { label: string; box: Box }[];
};

async function fixRow(id: string) {
  const s = await db.showcase.findUnique({ where: { id } });
  if (!s || s.status !== "ready") throw new Error("That showcase wasn't found.");
  return s;
}
async function sourceOf(templateId: string) {
  const t = await db.posterTemplate.findUnique({ where: { id: templateId }, select: { sourceImage: true } });
  if (!t?.sourceImage) throw new Error("The original design is missing.");
  return Buffer.from(t.sourceImage);
}
async function imageOf(id: string) {
  const i = await db.posterAiImage.findUnique({ where: { id } });
  if (!i) throw new Error("The poster image is missing.");
  return Buffer.from(i.data);
}

/** Everything the Fix screen shows: the poster now, its versions, and the design's map. */
export async function openFix(id: string): Promise<FixView> {
  await requireAdmin();
  const s = await fixRow(id);
  const { designMap, stillThere } = await import("@/lib/posters/design-map");
  const sharp = (await import("sharp")).default;
  const src = await sourceOf(s.templateId);
  const map = await designMap(s.templateId, src);
  const current = await imageOf(s.proImageId);
  const leftovers: FixView["leftovers"] = [];
  for (const it of map.items) if (it.role === "logo" && (await stillThere({ current, design: src, box: it.box }).catch(() => false))) leftovers.push({ label: it.label, box: it.box });
  const meta = await sharp(src).metadata();
  const g = s.generationId ? await db.posterAiGeneration.findUnique({ where: { id: s.generationId }, select: { record: true } }) : null;
  const rec = g ? (JSON.parse(g.record) as PosterGenerationRecord) : null;
  const revs = rec?.revisions ?? [];
  const cur = `/api/poster-ai/${s.proImageId}`;
  return {
    id: s.id, templateId: s.templateId, design: `/api/poster/source/${s.templateId}`, current: cur, width: meta.width ?? 1080, height: meta.height ?? 1350,
    versions: revs.length ? revs.map((r) => ({ version: r.version, image: r.imageUrl, note: r.version === 1 ? "First painting" : r.instruction.split("\n")[0].slice(0, 90), current: r.imageUrl === cur })) : [{ version: 1, image: cur, note: "First painting", current: true }],
    map: map.items, mapBy: map.by, fixState: s.fixState, canPaint: !!g, leftovers,
  };
}

/** Our own code changed the poster (no painter, no cost): store it as the next version. */
async function ownVersion(s: { id: string; generationId: string }, adminId: string, image: Buffer, note: string) {
  let imageId: string;
  if (s.generationId) {
    const { addOwnVersion } = await import("@/lib/posters/premium");
    imageId = await addOwnVersion({ userId: adminId, generationId: s.generationId, image, note });
  } else {
    imageId = (await db.posterAiImage.create({ data: { userId: adminId, mime: "image/jpeg", data: new Uint8Array(image) }, select: { id: true } })).id;
  }
  await db.showcase.update({ where: { id: s.id }, data: { proImageId: imageId } });
  revalidatePath("/admin/posters/showcase");
}

const box4 = (b: number[]): Box => { const [y0, x0, y1, x1] = b.map((v) => Math.max(0, Math.min(1000, Math.round(Number(v) || 0)))); return [Math.min(y0, y1), Math.min(x0, x1), Math.max(y0, y1), Math.max(x0, x1)]; };

/** Puts the original design back in the marked area, and remembers it as an element to keep next time. */
export async function fixBringBack(id: string, box: number[], remember: boolean): Promise<FixView> {
  const admin = await requireAdmin();
  const s = await fixRow(id);
  const { restoreArea, designMap, saveDesignMap } = await import("@/lib/posters/design-map");
  const b = box4(box);
  const src = await sourceOf(s.templateId);
  const image = await restoreArea({ current: await imageOf(s.proImageId), design: src, box: b });
  await ownVersion(s, admin.id, image, "Brought back the original in one area");
  if (remember) {
    const map = await designMap(s.templateId, src);
    map.items.push({ id: Math.random().toString(36).slice(2, 9), label: "Kept by you", role: "keep", box: b });
    await saveDesignMap(s.templateId, { ...map, by: "admin", at: new Date().toISOString() });
  }
  await audit(admin.id, "showcase.fix.restore", id);
  return openFix(id);
}

/** Draws the real Knotfy page into a screen the admin marked (snapped to the screen's edges). */
export async function fixScreenHere(id: string, corners: number[][]): Promise<FixView> {
  const admin = await requireAdmin();
  const s = await fixRow(id);
  const { applyDesignMap, designMap, saveDesignMap, snapScreen } = await import("@/lib/posters/design-map");
  const src = await sourceOf(s.templateId);
  const q = corners.slice(0, 4).map(([x, y]) => [Math.max(0, Math.min(1000, Number(x) || 0)), Math.max(0, Math.min(1000, Number(y) || 0))]) as [Pt, Pt, Pt, Pt];
  if (q.length !== 4) throw new Error("Mark the screen first.");
  const snapped = await snapScreen(src, q);
  const xs = snapped.map((p) => p[0]), ys = snapped.map((p) => p[1]);
  const item: MapItem = { id: Math.random().toString(36).slice(2, 9), label: "Screen (marked by you)", role: "screen", box: [Math.min(...ys), Math.min(...xs), Math.max(...ys), Math.max(...xs)], corners: snapped };
  const one: DesignMap = { items: [item], by: "admin", at: new Date().toISOString() };
  const r = await applyDesignMap({ painted: await imageOf(s.proImageId), design: src, map: one, screens: true });
  await ownVersion(s, admin.id, r.image, "Knotfy page drawn into a screen");
  const map = await designMap(s.templateId, src);
  await saveDesignMap(s.templateId, { items: [...map.items, item], by: "admin", at: new Date().toISOString() });
  await audit(admin.id, "showcase.fix.screen", id);
  return openFix(id);
}

/** Saves the admin's corrections to the design's map (what to keep, where screens are). */
export async function saveFixMap(id: string, items: MapItem[]): Promise<FixView> {
  const admin = await requireAdmin();
  const s = await fixRow(id);
  const { cleanMap, saveDesignMap } = await import("@/lib/posters/design-map");
  await saveDesignMap(s.templateId, cleanMap({ items }, "admin"));
  await audit(admin.id, "showcase.map.save", s.templateId);
  return openFix(id);
}

/** Runs the design's map over the poster again (kept elements back, screens redrawn). No painter, no cost. */
export async function fixApplyMap(id: string): Promise<FixView> {
  const admin = await requireAdmin();
  const s = await fixRow(id);
  const { applyDesignMap, designMap } = await import("@/lib/posters/design-map");
  const src = await sourceOf(s.templateId);
  const map = await designMap(s.templateId, src);
  if (!map.items.length) return openFix(id);
  const r = await applyDesignMap({ painted: await imageOf(s.proImageId), design: src, map, screens: true });
  await ownVersion(s, admin.id, r.image, "Kept elements put back, screens redrawn");
  return openFix(id);
}

/** Goes back to an earlier version (later versions stay in the list). */
export async function fixUseVersion(id: string, version: number): Promise<FixView> {
  const admin = await requireAdmin();
  const s = await fixRow(id);
  const g = s.generationId ? await db.posterAiGeneration.findUnique({ where: { id: s.generationId } }) : null;
  if (!g) return openFix(id);
  const rec = JSON.parse(g.record) as PosterGenerationRecord;
  const r = rec.revisions?.find((x) => x.version === version);
  if (!r) return openFix(id);
  const imageId = r.imageUrl.replace(/^\/api\/poster-ai\//, "");
  rec.outputImageUrl = r.imageUrl; rec.currentVersion = version;
  await db.posterAiGeneration.update({ where: { id: g.id }, data: { imageId, record: JSON.stringify(rec) } });
  await db.showcase.update({ where: { id: s.id }, data: { proImageId: imageId } });
  await audit(admin.id, "showcase.fix.version", id, String(version));
  revalidatePath("/admin/posters/showcase");
  return openFix(id);
}

/** Asks the painter to change only the marked area. Runs in the background; the page polls fixStatus. */
export async function fixWithPainter(id: string, box: number[], instruction: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const s = await fixRow(id);
  const text = String(instruction ?? "").trim().slice(0, 600);
  if (!text) return { ok: false, error: "Say what should change in the marked area." };
  if (!s.generationId) return { ok: false, error: "This pair was made before area fixes existed. Generate it again to fix single areas with the painter." };
  if (s.fixState === "working" && s.fixStarted && Date.now() - s.fixStarted.getTime() < 330_000) return { ok: false, error: "A fix is already running on this poster." };
  await db.showcase.update({ where: { id }, data: { fixState: "working", fixStarted: new Date() } });
  const b = box4(box);
  const painter = s.painter === "gemini-3.1-flash-lite-image" ? "gemini-3.1-flash-lite-image" : "gpt-image-2.6-sunburst";
  after(() => withJob(`${id}-fix`, async () => {
    try {
      const { showcaseAreaFix } = await import("@/lib/posters/premium");
      const r = await showcaseAreaFix({ userId: admin.id, generationId: s.generationId, box: b, instruction: text, painter });
      if (!r.ok) { await db.showcase.update({ where: { id }, data: { fixState: `failed: ${r.error}` } }); return; }
      await db.showcase.update({ where: { id }, data: { fixState: "", proImageId: r.imageId, costUsd: { increment: r.costUsd } } });
      await audit(admin.id, "showcase.fix.paint", id, `$${r.costUsd.toFixed(3)}`);
    } catch (e) {
      log("showcase", "error", "area fix crashed", { error: errInfo(e) });
      await db.showcase.update({ where: { id }, data: { fixState: "failed: The painter couldn't finish. Nothing on the poster changed." } }).catch(() => null);
    }
  }));
  return { ok: true };
}

export async function fixStatus(id: string): Promise<{ state: "working" | "done" | "failed"; error: string }> {
  await requireAdmin();
  const s = await db.showcase.findUnique({ where: { id }, select: { fixState: true, fixStarted: true } });
  if (!s) return { state: "failed", error: "Not found." };
  if (s.fixState === "working") {
    if (s.fixStarted && Date.now() - s.fixStarted.getTime() > 330_000) {
      const error = "It took longer than the server allows and was stopped. Nothing on the poster changed; try again.";
      await db.showcase.update({ where: { id }, data: { fixState: `failed: ${error}` } });
      return { state: "failed", error };
    }
    return { state: "working", error: "" };
  }
  if (s.fixState.startsWith("failed")) {
    await db.showcase.update({ where: { id }, data: { fixState: "" } });
    return { state: "failed", error: s.fixState.replace(/^failed:\s*/, "") };
  }
  revalidatePath("/admin/posters/showcase");
  return { state: "done", error: "" };
}
