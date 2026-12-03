"use server";
import * as z from "zod/v4";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { askJSON, aiOn } from "@/lib/ai";
import { KNOWLEDGE } from "@/lib/assistant/brain";

/**
 * The helper on knotfy.com for visitors (no account): answers "how does it work?", "how much?", "is it
 * hard?" in simple words and points to the next step. Capped per visitor and per day to keep AI costs flat.
 */
const SITE_PLACES = {
  signup: { label: "Create my page", href: "/signup" },
  pricing: { label: "See prices", href: "/pricing" },
  example: { label: "See a real seller's page", href: "/p/uckayle" },
  login: { label: "Log in", href: "/login" },
  contact: { label: "Talk to the Knotfy team", href: "/contact" },
} as const;
type SitePlace = keyof typeof SITE_PLACES;
const Reply = z.object({
  reply: z.string().describe("Plain, warm, short answer (1-4 sentences or short numbered steps)"),
  go: z.enum([...(Object.keys(SITE_PLACES) as SitePlace[]), "none"]).describe("The one button that helps most next, or 'none'"),
});
const PER_VISITOR = 25, PER_DAY = 600;

async function bump(key: string, max: number) {
  const row = await db.setting.findUnique({ where: { key } });
  const n = Number(row?.value ?? 0);
  if (n >= max) return false;
  await db.setting.upsert({ where: { key }, create: { key, value: "1" }, update: { value: String(n + 1) } });
  return true;
}

export async function siteAsk(input: { text: string; history: { role: "user" | "assistant"; text: string }[] }): Promise<{ ok: true; reply: string; go: { label: string; href: string } | null } | { ok: false; error: string }> {
  const text = String(input.text ?? "").trim().slice(0, 800);
  if (!text) return { ok: false, error: "Type your question." };
  if (!aiOn()) return { ok: false, error: "The helper is resting right now. You can still create your page for free." };
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "anon";
  const day = new Date().toISOString().slice(0, 10);
  if (!(await bump(`siteask:${day}`, PER_DAY)) || !(await bump(`siteask:${day}:${ip}`, PER_VISITOR))) {
    return { ok: false, error: "That's a lot of questions for today! Create your free page and the helper inside will keep helping you." };
  }
  const convo = (input.history ?? []).slice(-6).map((t) => `${t.role === "user" ? "Visitor" : "Helper"}: ${String(t.text).slice(0, 800)}`).join("\n");
  const system = `You are the friendly helper on knotfy.com, talking to a visitor who sells (or wants to sell) on WhatsApp, Instagram or TikTok. Many visitors are new to apps and websites: use simple, everyday words, no tech words. If they write in Pidgin, answer in simple Pidgin. Talk about what changes for THEM (buyers trust them, see prices before asking, order on WhatsApp), not Knotfy's features. Only say things that are true from the facts below; never promise sales numbers; Knotfy never replies to buyers for them. Setting up takes about 2 minutes on a phone: name, WhatsApp number, what they sell, a few photos, and Knotfy names the products. Knotfy is not business registration and has nothing to do with CAC: claiming knotfy.com/<name> only reserves that link on Knotfy; CAC registration is separate and optional. If asked something you don't know, offer "contact".
${KNOWLEDGE}`;
  const out = await askJSON(Reply, system, `${convo}\nVisitor: ${text}`, { effort: "low", maxTokens: 700, name: "site-helper" });
  if (!out) return { ok: false, error: "Sorry, I couldn't answer just now. Try again in a moment." };
  return { ok: true, reply: out.reply, go: out.go !== "none" ? SITE_PLACES[out.go] : null };
}
