import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type * as z from "zod/v4";
import { db } from "./db";
import { effectivePlan } from "./plans";

/**
 * One small door to Claude. Every feature that uses it also has a rule-based fallback,
 * so the product keeps working with no key (local dev) or when the API is unavailable.
 */
export const aiOn = () => Boolean(process.env.ANTHROPIC_API_KEY);
const MODEL = process.env.AI_MODEL || "claude-opus-5-5";

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());

type Content = string | Anthropic.Beta.BetaContentBlockParam[];
type Effort = "low" | "medium" | "high";

/** Structured call: returns the parsed object, or null on refusal, truncation or any API error. */
export async function askJSON<S extends z.ZodType>(schema: S, system: string, content: Content, opts: { effort?: Effort; maxTokens?: number } = {}): Promise<z.infer<S> | null> {
  if (!aiOn()) return null;
  try {
    const res = await anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content }],
      output_config: { effort: opts.effort ?? "low", format: betaZodOutputFormat(schema) },
    });
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
    return res.parsed_output ?? null;
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) console.warn("[ai] rate limited");
    else if (e instanceof Anthropic.APIError) console.warn(`[ai] API error ${e.status}: ${e.message}`);
    else console.warn("[ai] failed:", e);
    return null;
  }
}

export function imageBlock(dataUrl: string): Anthropic.Beta.BetaImageBlockParam | null {
  const m = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  return { type: "image", source: { type: "base64", media_type: m[1] as "image/jpeg", data: m[2] } };
}

/* ── Plan metering ── */
export const AI_LIMITS = { free: 15, seller: 600 } as const;
const month = () => new Date().toISOString().slice(0, 7);

type U = { id: string; plan: string; planExpiresAt: Date | null };

export async function aiQuota(u: U) {
  const limit = AI_LIMITS[effectivePlan(u)];
  const row = await db.aiUsage.findUnique({ where: { userId_month: { userId: u.id, month: month() } } });
  const used = row?.count ?? 0;
  return { used, limit, left: Math.max(0, limit - used), on: aiOn() };
}

export async function chargeAi(userId: string) {
  const m = month();
  await db.aiUsage.upsert({ where: { userId_month: { userId, month: m } }, update: { count: { increment: 1 } }, create: { userId, month: m, count: 1 } });
}

/** Shared voice for everything customer-facing. */
export const VOICE = `You write for small online sellers in Nigeria and across Africa who sell through WhatsApp, Instagram and TikTok.
Write like a sharp, friendly local business person: short sentences, warm, confident, never corporate, never cringe.
Use the currency symbol given. Never invent prices, stock, delivery times or policies that were not provided.`;
