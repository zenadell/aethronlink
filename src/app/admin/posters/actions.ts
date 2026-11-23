"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { setFeature } from "@/lib/features";
import { blankDoc, draftFromImage, originalize } from "@/lib/posters/draft";
import { draftOverlay } from "@/lib/posters/overlay";
import { buildFromTools, runTools } from "@/lib/posters/tools";

/**
 * Licensed overlay: the vision map gives roles and logo/photo slots; when the poster-tools service is
 * configured it replaces every measurement (clean plate, fonts, sizes, colours) with pixel-exact ones.
 */
async function overlayDraft(bytes: Buffer, size: SizeKey) {
  const base = await draftOverlay(bytes, size).catch((e) => { console.warn("[posters] overlay failed", e); return null; });
  if (!base) return null;
  const logos = base.doc.layers.filter((l) => l.type === "image" && l.role === "logo").map((l) => ({ x: l.x, y: l.y, w: l.w, h: l.h }));
  const measured = await runTools(bytes, logos);
  if (!measured) return { ...base, notes: ["Poster tools service not configured or unreachable: used the basic cover method.", ...base.notes] };
  const built = buildFromTools(measured, base.doc, size);
  return { ...base, doc: built.doc, clean: built.clean, notes: built.notes };
}
import { CATEGORIES, isSize, normalizeDoc, parseDoc, SIZE_KEYS, sizeForAspect, type SizeKey } from "@/lib/posters/schema";

const MAX_IMAGE = 3_500_000; // data URL length; the browser downsizes to ≤1400px first
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
type Mode = "reference" | "licensed";
const isMode = (v: unknown): v is Mode => v === "reference" || v === "licensed";

/** One upload → one draft template. The vision call happens here, once, never at seller time. */
export async function ingestPoster(fd: FormData): Promise<{ ok: true; id: string; name: string; ai: boolean; ms: number } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const image = String(fd.get("image") ?? "");
  const m = image.match(DATA_URL);
  if (!m) return { ok: false, error: "That file isn't a JPEG, PNG or WebP image." };
  if (image.length > MAX_IMAGE) return { ok: false, error: "Image too large." };
  const mode: Mode = isMode(fd.get("mode")) ? (fd.get("mode") as Mode) : "reference";
  const size = sizeForAspect(Number(fd.get("w")) || 1080, Number(fd.get("h")) || 1080);
  const fileName = String(fd.get("fileName") ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").slice(0, 60);

  const started = Date.now();
  const bytes = Buffer.from(m[2], "base64");
  // Licensed: keep the original pixels and only replace the words and logo. Reference: rebuild as an original.
  const overlay = mode === "licensed" ? await overlayDraft(bytes, size) : null;
  const draft = overlay ?? (await draftFromImage(image, size));
  let doc = draft?.doc ?? blankDoc(size);
  const row = await db.posterTemplate.create({
    data: {
      name: draft?.name || fileName || "Untitled design", category: draft?.category ?? "general", sizes: size, layers: JSON.stringify(doc),
      sourceImage: bytes, mode, sourceUrl: String(fd.get("sourceUrl") ?? "").slice(0, 500), licenceNote: String(fd.get("licenceNote") ?? "").slice(0, 1000),
      notes: overlay ? ["Original artwork kept; only the words and logo are covered and replaced.", ...overlay.notes].join("\n") : draft ? "" : "AI couldn't read this image, so this starts from a blank layout. Rebuild it by hand.", createdById: admin.id,
    },
  });
  if (overlay) {
    doc = { ...doc, source: row.id };
    await db.posterTemplate.update({ where: { id: row.id }, data: { layers: JSON.stringify(doc), cleanImage: new Uint8Array(overlay.clean) } });
  } else if (draft && mode === "reference") {
    const o = originalize(doc, row.id);
    doc = o.doc;
    await db.posterTemplate.update({ where: { id: row.id }, data: { layers: JSON.stringify(doc), notes: o.notes.join("\n") } });
  }
  const ms = Date.now() - started;
  await audit(admin.id, "poster.ingest", row.id, `${mode} · ${overlay ? "overlay" : draft ? "AI draft" : "blank"} · ${(ms / 1000).toFixed(1)}s`);
  revalidatePath("/admin/posters");
  return { ok: true, id: row.id, name: row.name, ai: !!draft, ms };
}

export type TemplateMeta = { name: string; category: string; sizes: SizeKey[]; mode: Mode; sourceUrl: string; licenceNote: string };

export async function saveTemplate(id: string, doc: unknown, meta: TemplateMeta): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const t = await db.posterTemplate.findUnique({ where: { id }, select: { mode: true, status: true } });
  if (!t) return { ok: false, error: "Template not found." };
  const d = normalizeDoc(doc);
  const sizes = SIZE_KEYS.filter((k) => meta.sizes.includes(k));
  if (!sizes.includes(d.size)) sizes.unshift(d.size);
  const mode: Mode = isMode(meta.mode) ? meta.mode : "reference";
  await db.posterTemplate.update({
    where: { id },
    data: {
      layers: JSON.stringify(d), name: meta.name.trim().slice(0, 60) || "Untitled design",
      category: (CATEGORIES as readonly string[]).includes(meta.category) ? meta.category : "general", sizes: sizes.join(","),
      mode, sourceUrl: meta.sourceUrl.slice(0, 500), licenceNote: meta.licenceNote.slice(0, 1000),
      // Switching mode clears an old licence confirmation; it must be confirmed again to go live.
      ...(mode !== t.mode ? { licenceConfirmedAt: null, ...(t.status === "live" && mode === "licensed" ? { status: "draft" } : {}) } : {}),
    },
  });
  revalidatePath(`/admin/posters/${id}`); revalidatePath("/admin/posters");
  return { ok: true };
}

/** Approve (go live) or unpublish. Licensed designs need the founder to confirm the rights, which is recorded. */
export async function setTemplateLive(id: string, live: boolean, confirmRights: boolean): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const t = await db.posterTemplate.findUnique({ where: { id }, select: { mode: true, sourceUrl: true, licenceNote: true, licenceConfirmedAt: true, layers: true } });
  if (!t) return { ok: false, error: "Template not found." };
  if (live) {
    if (t.mode === "licensed") {
      if (!confirmRights && !t.licenceConfirmedAt) return { ok: false, error: "Tick the box to confirm you have the rights to use this design as-is." };
      if (!t.sourceUrl.trim() || !t.licenceNote.trim()) return { ok: false, error: "Licensed designs need the source and a licence note before going live." };
    }
    const doc = parseDoc(t.layers);
    if (!doc.layers.some((l) => l.type === "text" && l.role !== "decoration")) return { ok: false, error: "Give at least one text layer a role (business name, product name, price…) so sellers' details can fill it." };
  }
  await db.posterTemplate.update({ where: { id }, data: { status: live ? "live" : "draft", ...(live && t.mode === "licensed" && confirmRights ? { licenceConfirmedAt: new Date() } : {}) } });
  await audit(admin.id, live ? "poster.approve" : "poster.unpublish", id, t.mode === "licensed" ? `licensed · ${t.sourceUrl} · ${t.licenceNote}` : "reference");
  revalidatePath(`/admin/posters/${id}`); revalidatePath("/admin/posters");
  return { ok: true };
}

/** Re-runs the reference rebuild on the current layers (e.g. after switching a licensed draft to reference). */
export async function rebuildAsOriginal(id: string, doc: unknown): Promise<{ ok: boolean; doc?: ReturnType<typeof normalizeDoc>; notes?: string }> {
  await requireAdmin();
  let base = normalizeDoc(doc);
  const bg = base.layers[0];
  if (bg.type === "background" && bg.fill.kind === "source") {
    // An overlay keeps someone's artwork; an original must not. Rebuild the layers from the image first.
    const t = await db.posterTemplate.findUnique({ where: { id }, select: { sourceImage: true } });
    const draft = t?.sourceImage ? await draftFromImage(`data:image/jpeg;base64,${Buffer.from(t.sourceImage).toString("base64")}`, base.size) : null;
    if (!draft) return { ok: false };
    base = draft.doc;
  }
  const o = originalize(base, `${id}:${Date.now()}`);
  const notes = o.notes.join("\n");
  await db.posterTemplate.update({ where: { id }, data: { layers: JSON.stringify(o.doc), notes, mode: "reference", licenceConfirmedAt: null } });
  revalidatePath(`/admin/posters/${id}`);
  return { ok: true, doc: o.doc, notes };
}

/** Runs the vision draft again from the stored source image. */
export async function redraftTemplate(id: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const t = await db.posterTemplate.findUnique({ where: { id }, select: { sourceImage: true, mode: true, layers: true } });
  if (!t?.sourceImage) return { ok: false, error: "No source image stored." };
  const size = parseDoc(t.layers).size;
  const sz = isSize(size) ? size : "square";
  const src = Buffer.from(t.sourceImage);
  const overlay = t.mode === "licensed" ? await overlayDraft(src, sz) : null;
  const draft = overlay ?? (await draftFromImage(`data:image/jpeg;base64,${src.toString("base64")}`, sz));
  if (!draft) return { ok: false, error: "AI couldn't read the image. Check that AI is switched on, or edit by hand." };
  const o = overlay ? { doc: { ...overlay.doc, source: id }, notes: ["Original artwork kept; only the words and logo are covered and replaced.", ...overlay.notes] }
    : t.mode === "reference" ? originalize(draft.doc, `${id}:${Date.now()}`) : { doc: draft.doc, notes: [] as string[] };
  await db.posterTemplate.update({ where: { id }, data: { layers: JSON.stringify(o.doc), notes: o.notes.join("\n"), status: "draft", ...(overlay ? { cleanImage: new Uint8Array(overlay.clean) } : {}) } });
  await audit(admin.id, "poster.redraft", id);
  revalidatePath(`/admin/posters/${id}`);
  return { ok: true };
}

export async function deleteTemplate(id: string) {
  const admin = await requireAdmin();
  await db.posterTemplate.delete({ where: { id } }).catch(() => null);
  await audit(admin.id, "poster.delete", id);
  revalidatePath("/admin/posters");
}

/** One click: adds the bundled starter templates (original designs) as live, skipping any already added. */
export async function loadStarterTemplates(): Promise<void> {
  const admin = await requireAdmin();
  const { default: starters } = await import("@/lib/posters/starters.json");
  for (const s of starters as { name: string; category: string; sizes: string; layers: string; notes: string }[]) {
    if (await db.posterTemplate.findFirst({ where: { name: s.name }, select: { id: true } })) continue;
    const t = await db.posterTemplate.create({ data: { name: s.name, category: s.category, sizes: s.sizes, layers: s.layers, notes: s.notes, mode: "reference", status: "live", createdById: admin.id } });
    await audit(admin.id, "poster.approve", t.id, "starter template");
  }
  revalidatePath("/admin/posters");
}

/** Switches the poster maker on (live for sellers) or off (sellers see "coming soon"; admins can still test). */
export async function setPostersLive(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const on = fd.get("on") === "1";
  await setFeature("posters", on);
  await audit(admin.id, on ? "feature.on" : "feature.off", "posters", "Poster maker");
  revalidatePath("/admin/posters");
  revalidatePath("/dashboard/studio");
  revalidatePath("/"); revalidatePath("/pricing"); // plan cards say "coming soon" while it's off
}
