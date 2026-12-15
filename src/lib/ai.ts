import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type * as z from "zod/v4";
import { db } from "./db";
import { access, limitsFor } from "./plans";

/**
 * One small door to an LLM. Provider is picked by env:
 *   AI_PROVIDER=openai|anthropic (defaults to whichever key is set, OpenAI first).
 * Every feature that uses it also has a rule-based fallback, so the product keeps
 * working with no key (local dev) or when the API is unavailable.
 */
type Provider = "openai" | "anthropic";
function provider(): Provider | null {
  const want = process.env.AI_PROVIDER as Provider | undefined;
  if (want === "openai" && process.env.OPENAI_API_KEY) return "openai";
  if (want === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}
export const aiOn = () => provider() !== null;
const MODELS: Record<Provider, string> = { openai: "gpt-6-luna", anthropic: "claude-opus-5-5" };
const modelFor = (p: Provider) => process.env.AI_MODEL || MODELS[p];

let anthropicClient: Anthropic | null = null;
let openaiClient: OpenAI | null = null;
const anthropic = () => (anthropicClient ??= new Anthropic());
const openai = () => (openaiClient ??= new OpenAI());

/** Provider-neutral input: text plus optional images as data URLs (from the browser). */
export type AiInput = string | { text: string; images?: string[] };
type Effort = "low" | "medium" | "high";
const DATA_URL = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/;

/** Structured call: returns the parsed object, or null on refusal, truncation or any API error. */
export async function askJSON<S extends z.ZodType>(schema: S, system: string, input: AiInput, opts: { effort?: Effort; maxTokens?: number; name?: string; haiku?: boolean } = {}): Promise<z.infer<S> | null> {
  // haiku: use Claude Haiku (the cheapest) when its key is set; otherwise the usual provider
  const p = opts.haiku && process.env.ANTHROPIC_API_KEY ? "anthropic" : provider();
  if (!p) return null;
  const text = typeof input === "string" ? input : input.text;
  const images = (typeof input === "string" ? [] : input.images ?? []).filter((u) => DATA_URL.test(u));
  try {
    return p === "openai" ? await viaOpenAI(schema, system, text, images, opts) : await viaAnthropic(schema, system, text, images, opts);
  } catch (e) {
    const status = e instanceof OpenAI.APIError || e instanceof Anthropic.APIError ? e.status : undefined;
    if (status === 429) console.warn(`[ai:${p}] rate limited`);
    else if (status) console.warn(`[ai:${p}] API error ${status}: ${(e as Error).message}`);
    else console.warn(`[ai:${p}] failed:`, e);
    return null;
  }
}

async function viaOpenAI<S extends z.ZodType>(schema: S, system: string, text: string, images: string[], opts: { maxTokens?: number; name?: string }): Promise<z.infer<S> | null> {
  const res = await openai().responses.parse({
    model: modelFor("openai"),
    instructions: system,
    max_output_tokens: opts.maxTokens ?? 4000,
    input: [{ role: "user", content: [...images.map((url) => ({ type: "input_image" as const, image_url: url, detail: "auto" as const })), { type: "input_text" as const, text }] }],
    text: { format: zodTextFormat(schema, opts.name ?? "result") },
  });
  if (res.status === "incomplete") return null;
  return (res.output_parsed as z.infer<S> | null) ?? null;
}

async function viaAnthropic<S extends z.ZodType>(schema: S, system: string, text: string, images: string[], opts: { effort?: Effort; maxTokens?: number; haiku?: boolean }): Promise<z.infer<S> | null> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...images.map((u) => { const m = u.match(DATA_URL)!; return { type: "image" as const, source: { type: "base64" as const, media_type: m[1] as "image/jpeg", data: m[2] } }; }),
    { type: "text", text },
  ];
  const res = await anthropic().beta.messages.parse({
    ...(opts.haiku ? { model: "claude-haiku-5-5" } : { model: modelFor("anthropic"), betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
    max_tokens: opts.maxTokens ?? 4000,
    system,
    messages: [{ role: "user", content }],
    output_config: { effort: opts.effort ?? "low", format: betaZodOutputFormat(schema) },
  });
  if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
  return res.parsed_output ?? null;
}

/* ── Plan metering ── */
export const TRIAL_AI = 40; // trials get Pro features but a smaller AI allowance
const month = () => new Date().toISOString().slice(0, 7);

type U = { id: string; plan: string; planExpiresAt: Date | null; trialEndsAt?: Date | null; suspendedAt?: Date | null; tier?: string | null };

export async function aiQuota(u: U) {
  const a = access(u);
  const limit = !a.features ? 0 : a.state === "trial" ? TRIAL_AI : limitsFor(u).ai;
  const row = await db.aiUsage.findUnique({ where: { userId_month: { userId: u.id, month: month() } } });
  const used = row?.count ?? 0;
  return { used, limit, left: Math.max(0, limit - used), on: aiOn() };
}

export async function chargeAi(userId: string, n = 1) {
  const m = month();
  await db.aiUsage.upsert({ where: { userId_month: { userId, month: m } }, update: { count: { increment: n } }, create: { userId, month: m, count: n } });
}

/** Shared voice for everything customer-facing. */
export const VOICE = `You write for small online sellers in Nigeria and across Africa who sell through WhatsApp, Instagram and TikTok.
Write like a sharp, friendly local business person: short sentences, warm, confident, never corporate, never cringe.
Use the currency symbol given. Never invent prices, stock, delivery times or policies that were not provided.`;
