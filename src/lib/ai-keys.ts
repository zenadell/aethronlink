import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { db } from "./db";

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
function decrypt(stored: string) {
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
export async function withGemini<T>(call: (client: GoogleGenAI) => Promise<T>, model = ""): Promise<T> {
  const all = await geminiKeys();
  const keys = isImageModel(model) ? all.filter((k) => (paintRest.get(k.key) ?? 0) < Date.now()) : all;
  if (!keys.length) throw Object.assign(new Error(isImageModel(model) ? "No Gemini key with credit for painting. Add one in Admin → AI keys." : "No Gemini key. Add one in Admin → AI keys."), { status: isImageModel(model) ? 402 : 0 });
  let last: unknown = null;
  for (const k of keys) {
    const client = new GoogleGenAI({ apiKey: k.key, apiVersion: "v1beta" });
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const out = await call(client);
        if (k.id) void db.aiKey.update({ where: { id: k.id }, data: { lastOkAt: new Date(), uses: { increment: 1 } } }).catch(() => null);
        return out;
      } catch (e) {
        last = e;
        const s = statusOf(e);
        if (s === 503 || s === 500 || s === 504) { if (attempt < 2) { await sleep(attempt ? 5000 : 2000); continue; } break; } // busy: wait, then try the next key
        if (s === 402 || s === 403 || s === 401) { await rest(k, e, 60, model); break; } // no credit / not allowed: rest an hour
        if (s === 429) { await rest(k, e, 10, model); break; } // rate limited: rest 10 minutes
        throw e; // a real error in the request itself: another key won't help
      }
    }
  }
  throw last;
}

/** A drop-in for the engine: `client.interactions.create(...)` goes through the pool. */
export function pooledGeminiClient(): GoogleGenAI {
  return { interactions: { create: (params: unknown) => withGemini((c) => c.interactions.create(params as never), String((params as { model?: string })?.model ?? "")) } } as unknown as GoogleGenAI;
}
