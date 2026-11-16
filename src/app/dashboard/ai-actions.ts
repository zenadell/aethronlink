"use server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiOn, aiQuota, chargeAi } from "@/lib/ai";
import { captureByRules, captureSale, type Captured } from "@/lib/capture";
import { draftReply, postByRules, replyByRules, winBack, winBackByRules, writePost, type BizContext, type PostOut, type ReplyOut, type Tone } from "@/lib/studio";
import { fmtMoney } from "@/lib/money";

type Result<T> = { ok: true; data: T; left: number | null; note?: string } | { ok: false; error: string; upgrade?: boolean };
const MAX_IMAGE = 2_500_000; // ~1.8 MB decoded; the browser downsizes before sending
const TONES: Tone[] = ["friendly", "premium", "pidgin", "urgent"];

/** Runs the AI path if the seller has credits left, otherwise the rules path. Only successful AI calls are charged. */
async function withQuota<T>(needsAi: boolean, ai: () => Promise<T | null>, rules: () => T | null): Promise<Result<T>> {
  const user = await requireUser();
  const q = await aiQuota(user);
  if (q.on && q.left > 0) {
    const out = await ai();
    if (out) { await chargeAi(user.id); return { ok: true, data: out, left: q.left - 1 }; }
  }
  if (needsAi) {
    if (!q.on) return { ok: false, error: "Reading screenshots needs AI switched on for this workspace. Paste the text of the alert instead." };
    if (q.left <= 0) return { ok: false, error: `You've used all ${q.limit} AI actions this month.`, upgrade: q.limit < 100 };
    return { ok: false, error: "Couldn't read that one. Try a clearer screenshot or paste the text." };
  }
  const fallback = rules();
  if (!fallback) return { ok: false, error: "Nothing to work with yet." };
  return { ok: true, data: fallback, left: q.on ? q.left : null, note: q.on && q.left <= 0 ? `AI credits used up for this month. This is the basic version.` : undefined };
}

async function biz(userId: string): Promise<BizContext & { links: { id: string; slug: string; channels: { id: string; key: string; name: string }[] }[] }> {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { links: { include: { channels: true }, orderBy: { createdAt: "asc" } } } });
  const l = u.links.find((x) => x.trustEnabled) ?? u.links[0];
  return {
    business: u.businessName ?? u.name, currency: fmtMoney(0, u.currency).replace(/[\d.,\s]/g, "") || u.currency,
    delivery: l?.deliveryTime, areas: l?.deliveryAreas, payment: l?.paymentMethods, refund: l?.refundPolicy, city: l?.city,
    links: u.links,
  };
}

export async function aiReadSale(fd: FormData): Promise<Result<Captured>> {
  const user = await requireUser();
  const text = String(fd.get("text") ?? "");
  const image = String(fd.get("image") ?? "") || undefined;
  if (!text.trim() && !image) return { ok: false, error: "Paste the chat or alert, or add a screenshot." };
  if (image && image.length > MAX_IMAGE) return { ok: false, error: "That screenshot is too large. Try cropping it." };
  return withQuota(!!image && !text.trim(), () => captureSale({ text, image, currency: user.currency }), () => captureByRules(text));
}

export async function aiWritePost(fd: FormData): Promise<Result<PostOut>> {
  const user = await requireUser();
  const b = await biz(user.id);
  const product = String(fd.get("product") ?? "").trim().slice(0, 600);
  const price = String(fd.get("price") ?? "").trim().slice(0, 40);
  const tone = (TONES.includes(fd.get("tone") as Tone) ? fd.get("tone") : "friendly") as Tone;
  const image = String(fd.get("image") ?? "") || undefined;
  if (!product && !image) return { ok: false, error: "Tell us what you're selling, or add a photo." };
  if (image && image.length > MAX_IMAGE) return { ok: false, error: "That photo is too large." };

  const [linkId, channelId] = String(fd.get("channel") ?? "").split(":");
  const link = b.links.find((l) => l.id === linkId) ?? b.links[0];
  if (!link) return { ok: false, error: "Create a link first." };
  const ch = link.channels.find((c) => c.id === channelId);
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/${link.slug}${ch ? `/${ch.key}` : ""}`.replace(/^https?:\/\//, "");
  const channel = ch?.name ?? "Instagram";
  return withQuota(false, () => writePost({ product, price, tone, channel, link: url, image, biz: b }), () => postByRules({ product: product || "our new arrival", price, tone, link: url, biz: b }));
}

export async function aiReply(fd: FormData): Promise<Result<ReplyOut>> {
  const user = await requireUser();
  const b = await biz(user.id);
  const message = String(fd.get("message") ?? "").trim();
  const tone = (TONES.includes(fd.get("tone") as Tone) ? fd.get("tone") : "friendly") as Tone;
  if (!message) return { ok: false, error: "Paste what the buyer asked." };
  return withQuota(false, () => draftReply({ message, tone, biz: b }), () => replyByRules({ message, biz: b }));
}

export async function aiWinBack(fd: FormData): Promise<Result<{ message: string; phone: string | null }>> {
  const user = await requireUser();
  const c = await db.customer.findFirst({ where: { id: String(fd.get("id")), userId: user.id }, include: { sales: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!c) return { ok: false, error: "Customer not found." };
  const b = await biz(user.id);
  const tone = (TONES.includes(fd.get("tone") as Tone) ? fd.get("tone") : "friendly") as Tone;
  const bought = (c.sales[0]?.note ?? "").split(",")[0].trim();
  const days = Math.round((Date.now() - c.lastSaleAt.getTime()) / 864e5);
  const r = await withQuota(false,
    async () => { const m = await winBack({ name: c.name, bought, days, orders: c.orders, tone, biz: b }); return m ? { message: m, phone: c.phone } : null; },
    () => ({ message: winBackByRules({ name: c.name, bought, biz: b }), phone: c.phone }));
  if (r.ok) await db.customer.update({ where: { id: c.id }, data: { lastNudgedAt: new Date() } });
  return r;
}

export async function aiStatus() {
  const user = await requireUser();
  const q = await aiQuota(user);
  return { ...q, on: aiOn() };
}
