"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { findChannel, presetFor, think, type ActionKind, type ProposedAction, type Turn } from "@/lib/assistant/brain";
import { aiSignatureEdit, aiSignatureThree, aiWritePost } from "./ai-actions";
import { addChannel, logSale } from "./actions";
import { featureFor } from "@/lib/features";
import { PLACES, type Place } from "@/lib/assistant/brain";

/**
 * Knotfy Assistant (server side). Chatting is free (capped per day so it can't run up unlimited AI
 * costs); actions run only after the seller confirms, through the same actions the dashboard buttons
 * use, so plan limits and charges are identical (posters: poster credit; posts: AI action).
 */
const DAILY_CAP = 150;
const COST: Record<ActionKind, string> = {
  design_poster: "Uses 1 poster credit", edit_poster: "Uses 1 poster credit", write_post: "Uses 1 AI action",
  create_channel: "Free", log_sale: "Free", pause_link: "Free", resume_link: "Free", request_google: "Free", request_featured: "Free", set_city: "Free", set_category: "Free", set_message: "Free", write_description: "Free", set_delivery: "Free", name_product: "Free",
};

export type Go = { label: string; href: string };
export type AssistantReply = { ok: true; reply: string; action: (ProposedAction & { cost: string }) | null; go?: Go | null; tour?: string | null } | { ok: false; error: string };

export async function assistantSend(input: { text: string; history: Turn[]; photos: number; hasPoster: boolean; path?: string }): Promise<AssistantReply> {
  const user = await requireUser();
  const text = String(input.text ?? "").trim().slice(0, 1500);
  if (!text) return { ok: false, error: "Type a message." };
  const day = new Date(); day.setHours(0, 0, 0, 0);
  if ((await db.assistantMessage.count({ where: { userId: user.id, role: "user", createdAt: { gte: day } } })) >= DAILY_CAP) {
    return { ok: false, error: "You've reached today's chat limit. It resets at midnight. Everything is still in your dashboard menu." };
  }
  await db.assistantMessage.create({ data: { userId: user.id, role: "user", text } });
  const history = (input.history ?? []).slice(-8).map((t) => ({ role: t.role === "assistant" ? "assistant" as const : "user" as const, text: String(t.text).slice(0, 1500) }));
  const [postersOn, studioOn, appOn, reviewsOn, smart] = await Promise.all([featureFor("posters", user), featureFor("assistant", user), featureFor("homeApp", user), featureFor("buyerReviews", user), featureFor("smartHelp", user)]);
  const path = String(input.path ?? "").startsWith("/dashboard") ? String(input.path).slice(0, 80) : "";
  const out = await think({ user }, text, history, { photos: Math.max(0, Math.min(6, Number(input.photos) || 0)), hasPoster: !!input.hasPoster, postersOn, studioOn, appOn, reviewsOn, path, smart });
  await db.assistantMessage.create({ data: { userId: user.id, role: "assistant", text: out.reply.slice(0, 4000) } });
  return { ok: true, reply: out.reply, action: out.action ? { ...out.action, cost: COST[out.action.kind] } : null, go: out.go ? await placeLink(user.id, out.go) : null, tour: out.tour ?? null };
}

/** A "Take me there" button: the label and the exact spot (their own page for "my_page"). */
async function placeLink(userId: string, p: Place): Promise<Go | null> {
  const pl = PLACES[p];
  if (pl.href !== "@mypage") return { label: pl.label, href: pl.href };
  const l = await db.link.findFirst({ where: { userId }, orderBy: { createdAt: "asc" }, select: { slug: true } });
  return l ? { label: pl.label, href: `/p/${l.slug}` } : { label: PLACES.new_page.label, href: PLACES.new_page.href };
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

export type RunResult =
  | { ok: true; kind: "text"; text: string; copy?: string; go?: Go }
  | { ok: true; kind: "posters"; text: string; items: { id: string; image: string }[]; caption: string }
  | { ok: false; error: string; upgrade?: boolean };

export async function assistantRun(a: ProposedAction, ctx: { photoIds: string[]; poster?: { id: string } }): Promise<RunResult> {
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
      const r = await aiSignatureThree(fd);
      if (!r.ok) return { ok: false, error: r.error, upgrade: r.upgrade };
      return { ok: true, kind: "posters", text: `Here are ${r.items.length} designs. Tap one to see it big, download it, or tell me what to change. ${r.creditsLeft} poster credit${r.creditsLeft === 1 ? "" : "s"} left.`, items: r.items, caption: r.caption };
    }
    case "edit_poster": {
      if (!ctx.poster) return { ok: false, error: "Design a poster first, then tell me what to change." };
      const r = await aiSignatureEdit({ id: ctx.poster.id, request: a.brief });
      if (!r.ok) return { ok: false, error: r.error, upgrade: r.upgrade };
      return { ok: true, kind: "posters", text: `${r.reply ?? "Done."} ${r.creditsLeft} poster credit${r.creditsLeft === 1 ? "" : "s"} left.`, items: [{ id: r.id, image: r.image }], caption: "" };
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
    case "request_google": {
      const { googleListed } = await import("@/lib/plans");
      if (!googleListed(user)) return { ok: false, error: "Showing on Google is part of Pro and Business.", upgrade: true };
      const { askGoogleFaster, startGoogleJourney } = await import("./google-actions");
      const r = await askGoogleFaster();
      if (r.ok) return { ok: true, kind: "text", text: "Done! Your page is in the queue for Google. The Knotfy team sends it, usually within a day, and we'll tell you when to search your name." };
      if (r.error?.startsWith("Finish your page")) {
        const href = await startGoogleJourney();
        return { ok: true, kind: "text", text: "Google only shows complete pages, so let's finish yours first. I'll show you each step, and the moment it's complete we send it to Google for you.", go: { label: "Show me the first step", href } };
      }
      return { ok: false, error: r.error ?? "Something went wrong." };
    }
    case "request_featured": {
      const { requestFeatured } = await import("./featured-actions");
      const r = await requestFeatured();
      if (r.error) return { ok: false, error: r.error, upgrade: r.error.includes("Pro and Business") };
      return { ok: true, kind: "text", text: r.ok ?? "Done.", go: r.go ? { label: "Show me the first step", href: r.go } : undefined };
    }
    // Smart helper: one careful change at a time, only after they tapped "Do it".
    case "set_city":
    case "set_category":
    case "set_message":
    case "write_description":
    case "set_delivery":
    case "name_product": {
      if (!(await featureFor("smartHelp", user))) return { ok: false, error: "That isn't switched on yet. Use the button to open the right page." };
      const ch = await import("@/lib/helper/changes");
      let r: { ok?: string; error?: string };
      if (a.kind === "set_city") r = await ch.setCity(link.id, link.slug, a.value);
      else if (a.kind === "set_category") r = await ch.setCategory(link.id, link.slug, a.value);
      else if (a.kind === "set_message") {
        const { sellerVoice } = await import("@/lib/message-check");
        if (sellerVoice(a.value)) return { ok: false, error: "That reads like you talking. The starting message is what the BUYER sends you, like \u201cHi! I'd like to order from you.\u201d Tell me again and I'll set it." };
        r = await ch.setMessage(link.id, link.slug, a.value);
      } else if (a.kind === "set_delivery") r = a.field ? await ch.setPromise(link.id, link.slug, a.field, a.value) : { error: "Tell me which detail: delivery time, where you deliver, payment, or refunds." };
      else if (a.kind === "name_product") r = await ch.setProduct(link.id, link.slug, a.index, a.value, a.price);
      else {
        const { writeBio } = await import("./bio-actions");
        const w = await writeBio({ linkId: link.id, mode: "page" });
        r = w.bio ? await ch.setBio(link.id, link.slug, w.bio) : { error: w.error ?? "I couldn't write it just now. Try again in a moment." };
        if (w.bio && r.ok) return { ok: true, kind: "text", text: "Done. Here's your new description, now on your page:", copy: w.bio, go: { label: "See my page", href: `/p/${link.slug}` } };
      }
      return r.ok ? { ok: true, kind: "text", text: r.ok, go: { label: "See my page", href: `/p/${link.slug}` } } : { ok: false, error: r.error ?? "That didn't work. Try again." };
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
