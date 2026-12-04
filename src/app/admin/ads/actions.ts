"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { aiOn } from "@/lib/ai";
import { db } from "@/lib/db";
import { suggestSignature, suggestSwap, type SigSuggestion } from "@/lib/marketing/ad-copy";
import { roomFor, swapFromTools, type SwapData, type ToolsResult } from "@/lib/posters/swap";
import { lastToolsError, runTools, toolsOn } from "@/lib/posters/tools";

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

export type SwapLineView = { id: string; text: string; room: number; family: string | null; weight: number; score: number; align: string; caps: boolean };
export type SwapView = { id: string; name: string; lines: SwapLineView[]; notes: string[]; state: { edits: Record<string, string>; fonts: Record<string, string>; size: string; fit: string }; families: string[] };

const view = (id: string, name: string, data: SwapData, state: string): SwapView => {
  const s = JSON.parse(state || "{}") as Partial<SwapView["state"]>;
  return {
    id, name, notes: data.notes,
    lines: data.lines.map((l) => ({ id: l.id, text: l.text, room: roomFor(l), family: l.family, weight: l.weight, score: l.score, align: l.align, caps: l.caps })),
    state: { edits: s.edits ?? {}, fonts: s.fonts ?? {}, size: s.size ?? "original", fit: s.fit ?? "fit" },
    // Fonts a line can switch to: the ones matched well elsewhere on this poster, then dependable classics.
    families: [...new Set([...data.lines.filter((l) => l.family && l.score >= 0.6).map((l) => `${l.family}|${l.weight}`), "Montserrat|800", "Poppins|700", "Inter|800", "Archivo Black|400", "Anton|400", "Bebas Neue|400", "Playfair Display|700", "DM Serif Display|400", "Cinzel|700"])],
  };
};

/**
 * A finished poster → measured, ready for new words. Runs the poster-tools service once (OCR, LaMa clean
 * plate, font matching) and keeps the result, so reopening the same design is instant.
 */
export async function prepareSwap(input: { templateId?: string; image?: string; name?: string }): Promise<{ ok: true; ad: SwapView } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  let bytes: Buffer | null = null, name = (input.name ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").slice(0, 60);
  if (input.templateId) {
    const done = await db.adPoster.findFirst({ where: { kind: "swap", templateId: input.templateId }, orderBy: { updatedAt: "desc" }, select: { id: true, name: true, data: true, state: true } });
    if (done) return { ok: true, ad: view(done.id, done.name, JSON.parse(done.data) as SwapData, done.state) };
    const t = await db.posterTemplate.findUnique({ where: { id: input.templateId }, select: { sourceImage: true, name: true } });
    if (!t?.sourceImage) return { ok: false, error: "That design has no picture stored." };
    bytes = Buffer.from(t.sourceImage); name = name || t.name;
  } else {
    const m = (input.image ?? "").match(DATA_URL);
    if (!m) return { ok: false, error: "That file isn't a JPEG, PNG or WebP image." };
    bytes = Buffer.from(m[2], "base64");
  }
  if (!toolsOn()) return { ok: false, error: "The poster tools service isn't set up here (POSTER_TOOLS_URL and POSTER_TOOLS_KEY). It's what reads the words, erases them cleanly and matches the fonts." };
  const r = await runTools(bytes, []);
  if (!r) return { ok: false, error: `The poster tools service didn't finish${lastToolsError ? `: ${lastToolsError}` : ""}. A sleeping free Space can take a minute to wake: try again.` };
  const { data, clean } = await swapFromTools(r as unknown as ToolsResult);
  if (!data.lines.length) return { ok: false, error: "No words were found on that poster." };
  const row = await db.adPoster.create({ data: { kind: "swap", name: name || "Poster", templateId: input.templateId ?? null, sourceImage: new Uint8Array(bytes), cleanImage: new Uint8Array(clean), data: JSON.stringify(data), createdById: admin.id } });
  await audit(admin.id, "ad.swap.prepare", row.id, `${data.lines.length} lines · ${data.timing ?? "?"}s`);
  revalidatePath("/admin/ads");
  return { ok: true, ad: view(row.id, row.name, data, row.state) };
}

export async function openSwap(id: string): Promise<SwapView | null> {
  await requireAdmin();
  const a = await db.adPoster.findUnique({ where: { id }, select: { id: true, name: true, data: true, state: true, kind: true } });
  return a?.kind === "swap" ? view(a.id, a.name, JSON.parse(a.data) as SwapData, a.state) : null;
}

export async function deleteAd(id: string) {
  const admin = await requireAdmin();
  await db.adPoster.delete({ where: { id } }).catch(() => null);
  await audit(admin.id, "ad.delete", id);
  revalidatePath("/admin/ads");
}

/** AI words for a Knotfy design (Signature layouts). */
export async function suggestSignatureCopy(brief: string, layout: string): Promise<{ ok: true; copy: SigSuggestion } | { ok: false; error: string }> {
  await requireAdmin();
  if (!aiOn()) return { ok: false, error: "AI is off in this environment." };
  const copy = await suggestSignature(brief.slice(0, 600), layout);
  return copy ? { ok: true, copy } : { ok: false, error: "The AI couldn't write this one. Try again." };
}

/** AI words for every line of a finished design, each about as long as the line it replaces. */
export async function suggestSwapCopy(id: string, brief: string): Promise<{ ok: true; edits: Record<string, string> } | { ok: false; error: string }> {
  await requireAdmin();
  if (!aiOn()) return { ok: false, error: "AI is off in this environment." };
  const a = await db.adPoster.findUnique({ where: { id }, select: { data: true } });
  if (!a) return { ok: false, error: "That poster wasn't found." };
  const data = JSON.parse(a.data) as SwapData;
  const edits = await suggestSwap(brief.slice(0, 600), data.lines.map((l) => ({ id: l.id, text: l.text, room: roomFor(l) })));
  return edits ? { ok: true, edits } : { ok: false, error: "The AI couldn't write this one. Try again." };
}
