import "server-only";
import { createId } from "./ids";
import type { ModelRunMetric, PosterGenerationRecord, PosterTemplate } from "./types";

/**
 * Storage adapter for the premium AI poster engine (ported from the standalone poster-maker app).
 * The engine was written against the local disk with synchronous reads. Here every image lives in
 * the database; before a run we load the images it needs into this in-memory cache (prime), the
 * engine reads and writes the cache synchronously, and afterwards `flush` saves what it produced.
 * Same function names and signatures as the original storage.ts, so the engine code is unchanged.
 */

type Img = { base64: string; mimeType: string };
const cache = new Map<string, Img>();
const pendingImages = new Map<string, { userId: string | null; img: Img }>();
const pendingRecords: PosterGenerationRecord[] = [];
const pendingTemplates: PosterTemplate[] = [];
const pendingMetrics: ModelRunMetric[] = [];

export const imageUrl = (id: string) => `/api/poster-ai/${id}`;
export const templateUrl = (id: string) => `db:template:${id}`;
const idFromUrl = (url: string) => url.replace(/^\/api\/poster-ai\//, "");

/** Put an image the engine will read (the template's original upload, or an earlier output). */
export function prime(url: string, img: Img) { cache.set(url, img); }
export function forget(urls: string[]) { for (const u of urls) cache.delete(u); }

/* ── Engine-facing API (same as the original storage.ts) ── */

export function readPublicFileAsBase64(publicUrl: string): Img {
  const hit = cache.get(publicUrl);
  if (!hit) throw new Error(`Image not loaded for the poster engine: ${publicUrl}`);
  return hit;
}

let currentUser: string | null = null;
export function setOwner(userId: string | null) { currentUser = userId; }

export function saveGeneratedPosterFile(base64: string, mimeType: string): { publicUrl: string; id: string } {
  const id = createId();
  const url = imageUrl(id);
  const img = { base64, mimeType: mimeType || "image/jpeg" };
  cache.set(url, img);
  pendingImages.set(id, { userId: currentUser, img });
  return { publicUrl: url, id };
}

export function saveGenerationRecord(record: PosterGenerationRecord): PosterGenerationRecord {
  pendingRecords.push(record);
  return record;
}

export function appendTelemetryMetric(metric: ModelRunMetric): ModelRunMetric {
  pendingMetrics.push(metric);
  return metric;
}

export async function saveTemplate(template: PosterTemplate): Promise<PosterTemplate> {
  pendingTemplates.push(template);
  return template;
}

/** Saves what a run produced: images, the generation record, a template's new blueprint. */
export async function flush(userId: string) {
  const { db } = await import("@/lib/db");
  const used = new Set<string>();
  const records = pendingRecords.splice(0);
  const metrics = pendingMetrics.splice(0);
  for (const t of pendingTemplates.splice(0)) {
    const id = t.id.replace(/^db:template:/, "");
    await db.posterTemplate.update({ where: { id }, data: { blueprint: JSON.stringify(t.blueprint) } }).catch(() => null);
  }
  // Only keep images the final records point to (attempts that lost aren't stored).
  for (const r of records) used.add(idFromUrl(r.outputImageUrl));
  for (const [id, p] of pendingImages) {
    if (used.has(id)) await db.posterAiImage.create({ data: { id, userId: p.userId ?? userId, mime: p.img.mimeType, data: new Uint8Array(Buffer.from(p.img.base64, "base64")) } });
    cache.delete(imageUrl(id));
  }
  pendingImages.clear();
  const costUsd = metrics.reduce((a, m) => a + (m.cost?.totalCostUsd ?? 0), 0);
  return { records, costUsd };
}
