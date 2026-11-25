import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { db } from "./db";
import { errInfo, log } from "./syslog";

/**
 * Gemini key pool, managed in Admin → AI keys. Keys are stored encrypted with AUTH_SECRET and used in
 * order. When Google says a key is out of credit, unauthorised or rate limited, that key rests and the
 * next one is tried; when Google is just busy (503), the same key is retried after a short wait.
 * The GEMINI_API_KEY in Vercel's settings is always the last fallback.
 */

const secretKey = () => createHash("sha256").update(process.env.AUTH_SECRET || "knotfy-dev-secret").digest();
export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", secretKey(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
export function decrypt(stored: string) {
  const [iv, tag, enc] = stored.split(".").map((x) => Buffer.from(x, "base64"));
  const d = createDecipheriv("aes-256-gcm", secretKey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

type Key = { id: string | null; key: string; label: string };
const envKey = () => process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || "";
let cache: { at: number; keys: Key[] } | null = null;

/** Usable keys in order: the admin's keys (not resting), then the Vercel one. Cached for 30 seconds. */
export async function geminiKeys(): Promise<Key[]> {
  if (cache && Date.now() - cache.at < 30_000) return cache.keys;
  const rows = await db.aiKey.findMany({ where: { provider: "gemini", active: true, OR: [{ restUntil: null }, { restUntil: { lt: new Date() } }] }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }).catch(() => []);
  const keys: Key[] = rows.flatMap((r) => { try { return [{ id: r.id, key: decrypt(r.secret), label: r.label }]; } catch { return []; } });
  const env = envKey();
  if (env && !keys.some((k) => k.key === env)) keys.push({ id: null, key: env, label: "Vercel setting" });
  cache = { at: Date.now(), keys };
  return keys;
}
export const forgetKeyCache = () => { cache = null; };

/** True when at least one Gemini key could be used (the AI redesign can run). */
export async function geminiAvailable() {
  if (envKey()) return true;
  return (await geminiKeys()).length > 0;
}

const statusOf = (e: unknown) => (e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Stops waiting on a call that hangs (it's treated like "busy", status 408). */
const withTimeout = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(Object.assign(new Error(`No answer from Google in ${Math.round(ms / 1000)} s`), { status: 408 })), Math.max(5000, ms)))]);

// A key with no credit for IMAGE models (e.g. a free key) still works for planning and checking, so
// painting failures only skip that key for painting (in memory), and never rest it for everything.
const paintRest = new Map<string, number>();
const isImageModel = (m: string) => /image/.test(m);

async function rest(k: Key, e: unknown, minutes: number, model = "") {
  if (isImageModel(model)) { paintRest.set(k.key, Date.now() + minutes * 60_000); return; }
  cache = null;
  if (!k.id) return;
  await db.aiKey.update({ where: { id: k.id }, data: { restUntil: new Date(Date.now() + minutes * 60_000), lastError: String((e as Error)?.message ?? e).slice(0, 300), lastErrorAt: new Date() } }).catch(() => null);
}

/** Runs a Gemini call with the pool: busy → wait and retry; out of credit / limit → next key. */
export async function withGemini<T>(call: (client: GoogleGenAI) => Promise<T>, model = "", purpose = ""): Promise<T> {
  const all = await geminiKeys();
  const keys = isImageModel(model) ? all.filter((k) => (paintRest.get(k.key) ?? 0) < Date.now()) : all;
  if (!keys.length) throw Object.assign(new Error(isImageModel(model) ? "No Gemini key with credit for painting. Add one in Admin → AI keys." : "No Gemini key. Add one in Admin → AI keys."), { status: isImageModel(model) ? 402 : 0 });
  // Time budget: Google can take ~45 s just to answer "busy". Each call gets at most CALL_MS, a busy
  // reply gets one quick retry, and the whole step stops after STEP_MS with a clear "Google is busy"
  // error, so a bad Google day fails in under 2 minutes instead of hanging until Vercel's limit.
  const CALL_MS = isImageModel(model) ? 120_000 : 45_000;
  const STEP_MS = isImageModel(model) ? 150_000 : 100_000;
  const began = Date.now();
  const timedOut = () => Date.now() - began > STEP_MS;
  let last: unknown = null;
  let busyCount = 0;
  for (const k of keys) {
    if (timedOut()) break;
    const client = new GoogleGenAI({ apiKey: k.key, apiVersion: "v1beta" });
    const who = { model: model || "gemini", step: purpose || undefined, key: `${k.label} ····${k.key.slice(-4)}` };
    const name = purpose ? `${purpose} (${model || "gemini"})` : model || "gemini";
    for (let attempt = 0; attempt < 2; attempt++) {
      if (timedOut()) break;
      const t = Date.now();
      try {
        const out = await withTimeout(call(client), Math.min(CALL_MS, STEP_MS - (Date.now() - began) + 1000));
        log("gemini", "info", `${name} ok`, { ...who, attempt: attempt + 1 }, Date.now() - t);
        if (k.id) void db.aiKey.update({ where: { id: k.id }, data: { lastOkAt: new Date(), uses: { increment: 1 } } }).catch(() => null);
        return out;
      } catch (e) {
        last = e;
        const s = statusOf(e);
        const busy = s === 503 || s === 500 || s === 504 || s === 408;
        if (busy) busyCount++;
        const what = s === 408 ? "no answer in time" : busy ? (attempt < 1 ? "busy, retrying once" : "busy, trying the next key") : s === 402 || s === 403 || s === 401 ? "no credit / not allowed, resting this key 60 min" : s === 429 ? "daily or rate limit hit, resting this key 10 min" : "request error";
        log("gemini", busy ? "warn" : "error", `${name}: ${s || "error"} (${what})`, { ...who, attempt: attempt + 1, error: errInfo(e) }, Date.now() - t);
        if (busy) { if (attempt < 1 && !timedOut()) { await sleep(2000); continue; } break; } // busy: one quick retry, then the next key
        if (s === 402 || s === 403 || s === 401) { await rest(k, e, 60, model); break; } // no credit / not allowed: rest an hour
        if (s === 429) { await rest(k, e, 10, model); break; } // rate limited: rest 10 minutes
        throw e; // a real error in the request itself: another key won't help
      }
    }
  }
  const gaveUp = timedOut() || busyCount > 0;
  log("gemini", "error", `${purpose || model || "gemini"}: gave up after ${Math.round((Date.now() - began) / 1000)} s`, { keysTried: keys.length, googleBusy: busyCount, error: errInfo(last) }, Date.now() - began);
  if (gaveUp && statusOf(last) !== 429 && statusOf(last) !== 402) throw Object.assign(new Error("Google's AI is very busy right now. Try again in a few minutes."), { status: 503 });
  throw last;
}

/** A drop-in for the engine: `client.interactions.create(...)` goes through the pool. */
export function pooledGeminiClient(): GoogleGenAI {
  return { interactions: { create: async (params: unknown) => {
    const p = params as Params;
    // Reading, planning and checking go to GPT unless Gemini is chosen in Admin → AI keys (painting is separate).
    if (p?.response_format?.type !== "image" && (await plannerProvider()) === "gpt") return viaGpt(p);
    return withGemini((c) => c.interactions.create(params as never), String(p?.model ?? ""), purposeOf(p));
  } } } as unknown as GoogleGenAI;
}

/** A readable name for an engine step, from the instructions it sends (for the log). */
function purposeOf(p: { system_instruction?: string; response_format?: { type?: string } }) {
  const s = p?.system_instruction ?? "";
  if (p?.response_format?.type === "image") return "painting";
  if (/Edit Planner|Creative Director/i.test(s)) return "planning";
  if (/Design Systems Architect|TemplateBlueprint/i.test(s)) return "reading the design";
  if (/Quality Assurance|Quality, Seam|Regression Inspector/i.test(s)) return "quality check";
  if (/diff|revision|surgical/i.test(s)) return "planning a change";
  if (/label poster|template library/i.test(s)) return "labelling a design";
  return "";
}

/* ── Which AI plans and checks posters: GPT (OpenAI key) or Gemini (the key pool). Admin → AI keys. ── */

let plannerCache: { at: number; v: "gpt" | "gemini" } | null = null;
export async function plannerProvider(): Promise<"gpt" | "gemini"> {
  if (plannerCache && Date.now() - plannerCache.at < 30_000) return plannerCache.v;
  const row = await db.setting.findUnique({ where: { key: "ai:planner" } }).catch(() => null);
  const v = row?.value === "gemini" ? "gemini" : "gpt"; // GPT by default
  plannerCache = { at: Date.now(), v };
  return v;
}
export const forgetPlannerCache = () => { plannerCache = null; };

type Part = { type?: string; text?: string; data?: string; mime_type?: string };
type Params = { model?: string; system_instruction?: string; input?: Part[] | string; response_format?: { type?: string; mime_type?: string; schema?: unknown } };

/** Runs an engine step (reading the design, planning, quality check) on GPT, which can see images. */
async function viaGpt(p: Params) {
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({ timeout: 90_000, maxRetries: 1 });
  const model = process.env.PLANNER_MODEL || process.env.AI_MODEL || "gpt-6-luna";
  const parts = typeof p.input === "string" ? [{ type: "text", text: p.input }] : p.input ?? [];
  const content = parts.map((x) => (x.type === "image" && x.data
    ? { type: "input_image" as const, image_url: `data:${x.mime_type || "image/png"};base64,${x.data}`, detail: "high" as const }
    : { type: "input_text" as const, text: x.text ?? "" }));
  const json = p.response_format?.mime_type === "application/json" && p.response_format.schema;
  const name = purposeOf(p) || "engine step";
  const t = Date.now();
  try {
    const res = await client.responses.create({
      model, instructions: p.system_instruction ?? "", input: [{ role: "user", content }], max_output_tokens: 16000,
      ...(json ? { text: { format: { type: "json_schema" as const, name: "result", schema: p.response_format!.schema as Record<string, unknown>, strict: false } } } : {}),
    });
    log("gpt", "info", `${name} ok (${model})`, { model, step: name, inputTokens: res.usage?.input_tokens ?? null, outputTokens: res.usage?.output_tokens ?? null }, Date.now() - t);
    return { output_text: res.output_text, steps: [], usage: { total_input_tokens: res.usage?.input_tokens, total_output_tokens: res.usage?.output_tokens } };
  } catch (e) {
    log("gpt", "error", `${name} failed (${model})`, { model, step: name, error: errInfo(e) }, Date.now() - t);
    throw e;
  }
}
