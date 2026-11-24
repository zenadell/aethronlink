"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { encrypt, forgetKeyCache, withGemini } from "@/lib/ai-keys";

const done = () => { forgetKeyCache(); revalidatePath("/admin/ai-keys"); };

/** Adds a Gemini key (stored encrypted; only its last 4 characters are ever shown again). */
export async function addKey(fd: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const key = String(fd.get("key") ?? "").trim();
  const label = String(fd.get("label") ?? "").trim().slice(0, 40);
  if (!/^[A-Za-z0-9_\-]{20,200}$/.test(key)) return { ok: false, error: "That doesn't look like an API key. Copy it again from Google AI Studio." };
  const last4 = key.slice(-4);
  const all = await db.aiKey.findMany({ where: { provider: "gemini" }, select: { last4: true, position: true } });
  if (all.some((k) => k.last4 === last4)) return { ok: false, error: "A key ending in these characters is already added." };
  const row = await db.aiKey.create({ data: { provider: "gemini", label: label || `Key ${all.length + 1}`, secret: encrypt(key), last4, position: all.length ? Math.max(...all.map((k) => k.position)) + 1 : 0 }, select: { id: true } });
  await audit(admin.id, "aikey.add", row.id, `gemini …${last4}`);
  done();
  return { ok: true };
}

export async function removeKey(id: string) {
  const admin = await requireAdmin();
  const k = await db.aiKey.delete({ where: { id } }).catch(() => null);
  if (k) await audit(admin.id, "aikey.remove", id, `gemini …${k.last4}`);
  done();
}

export async function toggleKey(id: string) {
  await requireAdmin();
  const k = await db.aiKey.findUnique({ where: { id }, select: { active: true } });
  if (k) await db.aiKey.update({ where: { id }, data: { active: !k.active, restUntil: null } });
  done();
}

/** Moves a key up in the order (keys are tried top to bottom). */
export async function moveKeyUp(id: string) {
  await requireAdmin();
  const keys = await db.aiKey.findMany({ where: { provider: "gemini" }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const i = keys.findIndex((k) => k.id === id);
  if (i > 0) [keys[i - 1], keys[i]] = [keys[i], keys[i - 1]];
  await db.$transaction(keys.map((k, n) => db.aiKey.update({ where: { id: k.id }, data: { position: n } })));
  done();
}

/** Clears a key's rest so it's tried again now (e.g. after adding credit). */
export async function wakeKey(id: string) {
  await requireAdmin();
  await db.aiKey.update({ where: { id }, data: { restUntil: null, lastError: "" } });
  done();
}

/** Tests the pool with one tiny text request, and reports which key answered. */
export async function testKeys(): Promise<{ ok: boolean; text: string }> {
  await requireAdmin();
  forgetKeyCache();
  try {
    const r = await withGemini((c) => c.interactions.create({ api_version: "v1beta", model: "gemini-3.8-flash", store: false, input: [{ type: "text", text: "Reply with the single word: ready" }] } as never)) as { output_text?: string | null };
    revalidatePath("/admin/ai-keys");
    return { ok: true, text: `Working. Gemini replied “${(r.output_text ?? "ready").trim().slice(0, 20)}”.` };
  } catch (e) {
    revalidatePath("/admin/ai-keys");
    const s = (e as { status?: number }).status;
    return { ok: false, text: s === 503 ? "Google is very busy right now (not your keys). Try again in a few minutes." : `Not working: ${String((e as Error).message ?? e).slice(0, 160)}` };
  }
}

/** Chooses which AI reads the design, plans and checks posters: GPT (OpenAI key) or Gemini (the keys here). */
export async function setPlanner(v: "gpt" | "gemini") {
  const admin = await requireAdmin();
  const value = v === "gemini" ? "gemini" : "gpt";
  await db.setting.upsert({ where: { key: "ai:planner" }, update: { value }, create: { key: "ai:planner", value } });
  const { forgetPlannerCache } = await import("@/lib/ai-keys");
  forgetPlannerCache();
  await audit(admin.id, "ai.planner", null, value);
  revalidatePath("/admin/ai-keys");
}
