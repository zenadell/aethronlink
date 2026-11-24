"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { findChannel, presetFor, think, type ActionKind, type ProposedAction, type Turn } from "@/lib/assistant/brain";
import { aiPosterDesign, aiPosterEdit, aiWritePost } from "./ai-actions";
import { addChannel, logSale } from "./actions";
import type { PosterDoc } from "@/lib/posters/schema";
import { featureFor } from "@/lib/features";

/**
 * Knotfy Assistant (server side). Chatting is free (capped per day so it can't run up unlimited AI
 * costs); actions run only after the seller confirms, through the same actions the dashboard buttons
 * use, so plan limits and charges are identical (posters: poster credit; posts: AI action).
 */
const DAILY_CAP = 150;
const COST: Record<ActionKind, string> = {
  design_poster: "Uses 1 poster credit", edit_poster: "Uses 1 poster credit", write_post: "Uses 1 AI action",
  create_channel: "Free", log_sale: "Free", pause_link: "Free", resume_link: "Free",
};

export type AssistantReply = { ok: true; reply: string; action: (ProposedAction & { cost: string }) | null } | { ok: false; error: string };

export async function assistantSend(input: { text: string; history: Turn[]; photos: number; hasPoster: boolean }): Promise<AssistantReply> {
  const user = await requireUser();
  const text = String(input.text ?? "").trim().slice(0, 1500);
  if (!text) return { ok: false, error: "Type a message." };
  const day = new Date(); day.setHours(0, 0, 0, 0);
  if ((await db.assistantMessage.count({ where: { userId: user.id, role: "user", createdAt: { gte: day } } })) >= DAILY_CAP) {
    return { ok: false, error: "You've reached today's chat limit. It resets at midnight. Everything is still in your dashboard menu." };
  }
  await db.assistantMessage.create({ data: { userId: user.id, role: "user", text } });
  const history = (input.history ?? []).slice(-8).map((t) => ({ role: t.role === "assistant" ? "assistant" as const : "user" as const, text: String(t.text).slice(0, 1500) }));
  const postersOn = await featureFor("posters", user);
  const out = await think({ user }, text, history, { photos: Math.max(0, Math.min(6, Number(input.photos) || 0)), hasPoster: !!input.hasPoster, postersOn });
  await db.assistantMessage.create({ data: { userId: user.id, role: "assistant", text: out.reply.slice(0, 4000) } });
  return { ok: true, reply: out.reply, action: out.action ? { ...out.action, cost: COST[out.action.kind] } : null };
}

export async function assistantHistory(): Promise<Turn[]> {
  const user = await requireUser();
  const rows = await db.assistantMessage.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30, select: { role: true, text: true } });
  return rows.reverse().map((r) => ({ role: r.role === "assistant" ? "assistant" : "user", text: r.text }));
}

/** A photo sent in the chat: stored on the seller's main link as "chat" (used by posters, never on the profile). */
export async function assistantUpload(image: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const user = await requireUser();
  const m = String(image ?? "").match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return { ok: false, error: "That image couldn't be read. Try a JPG or PNG photo." };
  const bytes = Buffer.from(m[1], "base64");
  if (bytes.length > 900_000) return { ok: false, error: "That photo is too large." };
  const link = await db.link.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!link) return { ok: false, error: "Create your link first, then send photos." };
  const old = await db.linkPhoto.findMany({ where: { linkId: link.id, kind: "chat" }, orderBy: { createdAt: "desc" }, skip: 11, select: { id: true } });
  if (old.length) await db.linkPhoto.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  const p = await db.linkPhoto.create({ data: { linkId: link.id, kind: "chat", data: new Uint8Array(bytes), position: 0 } });
  return { ok: true, id: p.id };
}

type PosterOptions = Extract<Awaited<ReturnType<typeof aiPosterDesign>>, { ok: true }>["data"];
export type RunResult =
  | { ok: true; kind: "text"; text: string; copy?: string }
  | { ok: true; kind: "posters"; text: string; design: PosterOptions; brief: string; price: string }
  | { ok: true; kind: "poster"; text: string; doc: PosterDoc }
  | { ok: false; error: string; upgrade?: boolean };

export async function assistantRun(a: ProposedAction, ctx: { photoIds: string[]; poster?: { doc: unknown; linkId: string; photos: string[]; size?: string } }): Promise<RunResult> {
  const user = await requireUser();
  const links = await db.link.findMany({ where: { userId: user.id }, include: { channels: true }, orderBy: { createdAt: "asc" } });
  if (!links.length) return { ok: false, error: "Create your link first (Links → New link)." };
  const link = links.find((l) => a.link && l.slug === a.link.replace(/^.*\//, "").toLowerCase()) ?? links[0];
  const ch = findChannel(links, a.channel);
  const channelValue = ch ? `${ch.linkId}:${ch.channelId}` : `${link.id}:`;

  switch (a.kind) {
    case "design_poster": {
      const fd = new FormData();
      fd.set("channel", channelValue); fd.set("brief", a.brief); fd.set("price", a.price); fd.set("oldPrice", a.oldPrice); fd.set("lang", a.lang);
      fd.set("photos", (ctx.photoIds ?? []).join(","));
      const r = await aiPosterDesign(fd);
      if (!r.ok) return { ok: false, error: r.error, upgrade: r.upgrade };
      return { ok: true, kind: "posters", text: `Here are ${r.data.options.length} designs. Tap one to see it big, download it, tell me what to change, or tap ✦ AI redesign for a full-quality remake. ${r.data.creditsLeft} poster credit${r.data.creditsLeft === 1 ? "" : "s"} left.`, design: r.data, brief: a.brief, price: a.price };
    }
    case "edit_poster": {
      if (!ctx.poster) return { ok: false, error: "Design a poster first, then tell me what to change." };
      const r = await aiPosterEdit({ doc: ctx.poster.doc, request: a.brief, linkId: ctx.poster.linkId, photos: ctx.poster.photos, size: ctx.poster.size });
      if (!r.ok) return { ok: false, error: r.error, upgrade: r.upgrade };
      return { ok: true, kind: "poster", text: `${r.data.reply} ${r.data.creditsLeft} poster credit${r.data.creditsLeft === 1 ? "" : "s"} left.`, doc: r.data.doc };
    }
    case "write_post": {
      const fd = new FormData();
      fd.set("product", a.brief); fd.set("price", a.price); fd.set("tone", a.tone); fd.set("channel", channelValue);
      const r = await aiWritePost(fd);
      if (!r.ok) return { ok: false, error: r.error, upgrade: r.upgrade };
      const v = r.data.variants[0];
      const body = [v?.hook, v?.caption, r.data.hashtags.length ? r.data.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ") : ""].filter(Boolean).join("\n\n");
      return { ok: true, kind: "text", text: "Here's your post. Tap Copy and paste it where you post.", copy: body };
    }
    case "create_channel": {
      const fd = new FormData();
      fd.set("linkId", link.id);
      const p = presetFor(a.channel);
      if (p) fd.set("preset", p.key); else fd.set("name", a.channel);
      const r = await addChannel(undefined, fd);
      if (r?.error) return { ok: false, error: r.error, upgrade: r.upgrade };
      const made = await db.channel.findFirst({ where: { linkId: link.id }, orderBy: { createdAt: "desc" }, select: { key: true, name: true } });
      const url = `knotfy.com/${link.slug}/${made?.key ?? ""}`;
      return { ok: true, kind: "text", text: `${r?.ok ?? "Added."} Your new link for ${made?.name ?? a.channel}:`, copy: url };
    }
    case "log_sale": {
      const fd = new FormData();
      fd.set("amount", a.amount); fd.set("customerName", a.customer);
      if (a.ref) fd.set("ref", a.ref); else fd.set("channel", channelValue);
      const r = await logSale(undefined, fd);
      if (r?.error) return { ok: false, error: r.error };
      return { ok: true, kind: "text", text: r?.ok ?? "Sale logged." };
    }
    case "pause_link":
    case "resume_link": {
      const want = a.kind === "pause_link" ? "paused" : "active";
      if (link.status === want) return { ok: true, kind: "text", text: `knotfy.com/${link.slug} is already ${want === "active" ? "live" : "paused"}.` };
      await db.link.update({ where: { id: link.id }, data: { status: want } });
      revalidatePath("/dashboard", "layout");
      return { ok: true, kind: "text", text: want === "active" ? `knotfy.com/${link.slug} is live again.` : `knotfy.com/${link.slug} is paused. Buyers see a paused page until you switch it back on.` };
    }
  }
}
