"use server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiOn, aiQuota, chargeAi } from "@/lib/ai";
import { captureByRules, captureSale, type Captured } from "@/lib/capture";
import { draftReply, postByRules, replyByRules, winBack, winBackByRules, writePost, type BizContext, type PostOut, type ReplyOut, type Tone } from "@/lib/studio";
import { fmtMoney } from "@/lib/money";
import { editByAi, editByRules, pickByRules, pickTemplates, type Lang, type RepaintRequest } from "@/lib/posters/agent";
import { applyOps, fillDoc } from "@/lib/posters/patch";
import { creditBalance, mayUsePaidModels, spendCredit } from "@/lib/posters/credits";
import { featureFor } from "@/lib/features";
import { repaintOn, runRepaint } from "@/lib/posters/repaint";
import { emptyData, isSize, normalizeDoc, parseDoc, type PosterDoc, type SizeKey } from "@/lib/posters/schema";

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
  const r = await withQuota(false, () => writePost({ product, price, tone, channel, link: url, image, biz: b }), () => postByRules({ product: product || "our new arrival", price, tone, link: url, biz: b }));
  // Kept so it's still there after a refresh (Studio → My work).
  if (r.ok) await db.studioDraft.create({ data: { userId: user.id, kind: "post", input: [product || "From a photo", price].filter(Boolean).join(" · ").slice(0, 300), channel, output: JSON.stringify(r.data) } }).catch(() => null);
  return r;
}

export async function aiReply(fd: FormData): Promise<Result<ReplyOut>> {
  const user = await requireUser();
  const b = await biz(user.id);
  const message = String(fd.get("message") ?? "").trim();
  const tone = (TONES.includes(fd.get("tone") as Tone) ? fd.get("tone") : "friendly") as Tone;
  if (!message) return { ok: false, error: "Paste what the buyer asked." };
  const r = await withQuota(false, () => draftReply({ message, tone, biz: b }), () => replyByRules({ message, biz: b }));
  if (r.ok) await db.studioDraft.create({ data: { userId: user.id, kind: "reply", input: message.slice(0, 600), output: JSON.stringify(r.data) } }).catch(() => null);
  return r;
}

/* ── My work: everything the seller made in the Studio, newest first ── */
export type SavedWork = {
  posters: { id: string; image: string; kind: "signature" | "redesign"; at: string }[];
  drafts: { id: string; kind: "post" | "reply"; input: string; channel: string; at: string; post?: PostOut; reply?: ReplyOut }[];
};
export async function studioSaved(): Promise<SavedWork> {
  const user = await requireUser();
  const [gens, drafts] = await Promise.all([
    db.posterAiGeneration.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, take: 36, select: { id: true, imageId: true, templateId: true, updatedAt: true } }),
    db.studioDraft.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 40 }),
  ]);
  return {
    posters: gens.map((g) => ({ id: g.id, image: `/api/poster-ai/${g.imageId}`, kind: g.templateId.startsWith("signature:") ? "signature" : "redesign", at: g.updatedAt.toISOString() })),
    drafts: drafts.flatMap((d) => {
      try {
        const out = JSON.parse(d.output);
        return [{ id: d.id, kind: d.kind as "post" | "reply", input: d.input, channel: d.channel, at: d.createdAt.toISOString(), ...(d.kind === "post" ? { post: out as PostOut } : { reply: out as ReplyOut }) }];
      } catch { return []; }
    }),
  };
}
export async function deleteDraft(id: string) {
  const user = await requireUser();
  await db.studioDraft.deleteMany({ where: { id: String(id), userId: user.id } });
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

/* ── Poster maker: the AI picks templates and words; the renderer draws. ── */
type PosterOption = { templateId: string; name: string; why: string; sizes: SizeKey[]; doc: PosterDoc };
type PosterCtx = { linkId: string; photos: string[] };

const formatPrice = (raw: string, sym: string) => {
  const v = raw.trim().slice(0, 30);
  return /^[\d,.\s]+k?$/i.test(v) && /\d/.test(v) ? `${sym}${/k$/i.test(v) ? `${v.slice(0, -1).trim()}k` : Number(v.replace(/[,\s]/g, "")).toLocaleString("en")}` : v;
};

async function posterSetup(userId: string, fd: FormData) {
  const b = await biz(userId);
  const [linkId, channelId] = String(fd.get("channel") ?? "").split(":");
  const link = b.links.find((l) => l.id === linkId) ?? b.links[0];
  if (!link) return null;
  const ch = link.channels.find((c) => c.id === channelId);
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/${link.slug}${ch ? `/${ch.key}` : ""}`.replace(/^https?:\/\//, "");
  const rows = await db.linkPhoto.findMany({ where: { linkId: link.id }, select: { id: true, kind: true }, orderBy: { position: "asc" } });
  const all = rows.filter((r) => r.kind === "photo").map((r) => r.id);
  // Photos sent in the Assistant chat ("chat") can be chosen too; they never show on the profile.
  const usable = rows.filter((r) => r.kind === "photo" || r.kind === "chat").map((r) => r.id);
  const chosen = String(fd.get("photos") ?? "").split(",").filter((id) => usable.includes(id));
  const photos = [...chosen, ...all.filter((id) => !chosen.includes(id))];
  return { b, link, url, photos, logo: rows.find((r) => r.kind === "logo")?.id ?? null };
}

/** Out of poster credits: the Studio shows the packs (and the upgrade, for plans with a bigger allowance). */
const NO_CREDITS = "You've used all your poster credits. Get a pack to keep designing, or upgrade for more each month.";
const SOON = "Poster designs are coming soon.";

export async function aiPosterDesign(fd: FormData): Promise<Result<{ options: PosterOption[]; caption: string; ctx: PosterCtx; creditsLeft: number }>> {
  const user = await requireUser();
  if (!(await featureFor("posters", user))) return { ok: false, error: SOON };
  const bal = await creditBalance(user);
  if (bal.left <= 0) return { ok: false, error: NO_CREDITS, upgrade: true };
  const s = await posterSetup(user.id, fd);
  if (!s) return { ok: false, error: "Create a link first." };
  const brief = String(fd.get("brief") ?? "").trim().slice(0, 600);
  const lang: Lang = fd.get("lang") === "pidgin" ? "pidgin" : "english";
  const price = formatPrice(String(fd.get("price") ?? ""), s.b.currency);
  const oldPrice = formatPrice(String(fd.get("oldPrice") ?? ""), s.b.currency);
  if (!brief) return { ok: false, error: "Tell us what the poster is for." };

  const only = String(fd.get("template") ?? "");
  const rows = await db.posterTemplate.findMany({ where: { status: "live", ...(only ? { id: only } : {}) }, select: { id: true, name: true, category: true, sizes: true, layers: true }, orderBy: { createdAt: "desc" }, take: 60 });
  if (!rows.length) return { ok: false, error: only ? "That design isn't available any more. Pick another one." : "Pick a design from the library above, then press Make my poster." };
  const templates = rows.map((t) => {
    const doc = parseDoc(t.layers);
    const roles = [...new Set(doc.layers.filter((l) => !l.hidden && l.role !== "decoration").map((l) => l.role))];
    // Original-artwork templates have fixed-size text spots: tell the AI how long each slot can be.
    const limits = doc.source ? Object.fromEntries(doc.layers.flatMap((l) => (l.type === "text" && l.role !== "decoration" ? [[l.role, Math.max(4, Math.ceil(l.text.length * 1.15))]] : []))) : undefined;
    const lettering = doc.layers.filter((l) => l.type === "text" && l.lettering && !l.hidden);
    const headline = lettering.length ? lettering.map((l) => `${l.id}="${l.type === "text" ? l.text : ""}"`).join(" · ") : undefined;
    const others = doc.layers.flatMap((l) => (l.type === "text" && !l.hidden && l.role === "decoration" && !l.name.endsWith("(keep)") && l.text.trim() ? [{ id: l.id, text: l.text.slice(0, 80) }] : [])).slice(0, 12);
    return { id: t.id, name: t.name, category: t.category, size: doc.size, roles, others, limits, headline, doc, sizes: t.sizes.split(",").filter(isSize) };
  });
  const brief4ai = { brief, price, oldPrice, lang, business: s.b.business, link: s.url, templates, hasPhoto: s.photos.length > 0 };
  const r = await withQuota(false, () => pickTemplates(brief4ai), () => pickByRules(brief4ai));
  if (!r.ok) return r;
  const options = r.data.picks.flatMap((p): PosterOption[] => {
    const t = templates.find((x) => x.id === p.templateId);
    if (!t) return [];
    const data = { ...emptyData(), ...p.copy, business_name: s.b.business, price: price || (lang === "pidgin" ? "DM for price" : "Ask for price"), old_price: oldPrice, link: s.url, photos: s.photos, logo: s.logo, extra: p.extra };
    return [{ templateId: t.id, name: t.name, why: p.why, sizes: t.sizes.length ? t.sizes : [t.size], doc: fillDoc(t.doc, data) }];
  });
  if (!options.length) return { ok: false, error: "Couldn't put a design together this time. Nothing was charged; try again." };
  await spendCredit(user, { note: "design" });
  if (only) await db.posterTemplate.update({ where: { id: only }, data: { uses: { increment: 1 } }, select: { id: true } }).catch(() => null);
  return { ...r, data: { options, caption: r.data.caption, ctx: { linkId: s.link.id, photos: s.photos }, creditsLeft: bal.left - 1 } };
}

export async function aiPosterEdit(input: { doc: unknown; request: string; linkId: string; photos: string[]; size?: string }): Promise<Result<{ doc: PosterDoc; reply: string; applied: number; creditsLeft: number }>> {
  const user = await requireUser();
  if (!(await featureFor("posters", user))) return { ok: false, error: SOON };
  const bal = await creditBalance(user);
  if (bal.left <= 0) return { ok: false, error: NO_CREDITS, upgrade: true };
  const request = String(input.request ?? "").trim().slice(0, 400);
  if (!request) return { ok: false, error: "Say what you'd like to change." };
  const link = await db.link.findFirst({ where: { id: String(input.linkId), userId: user.id }, select: { id: true } });
  if (!link) return { ok: false, error: "Link not found." };
  const rows = await db.linkPhoto.findMany({ where: { linkId: link.id }, select: { id: true, kind: true }, orderBy: { position: "asc" } });
  const owned = rows.filter((r) => r.kind === "photo" || r.kind === "chat").map((r) => r.id);
  const photos = [...(input.photos ?? []).filter((id) => owned.includes(id)), ...owned.filter((id) => !(input.photos ?? []).includes(id))];
  const ctx = { photos, logo: rows.find((r) => r.kind === "logo")?.id ?? null };
  const doc = normalizeDoc(input.doc);
  const r = await withQuota(false, () => editByAi({ doc, request, photos: photos.length }), () => editByRules(doc, request, photos.length));
  if (!r.ok) return r;
  const out = applyOps(doc, r.data.ops, ctx);
  let reply = out.applied ? r.data.reply : r.data.ops.length ? "I couldn't apply that change. Try saying it another way." : r.data.reply;
  let next = out.doc;
  let applied = out.applied;
  const left = r.left;

  // Repaints: the image model changes only a boxed area of a fresh render of the recipe (see lib/posters/repaint.ts).
  // Free Qwen first; paid models only as a backup for paying customers.
  const jobs: RepaintRequest[] = "repaints" in r.data ? (r.data.repaints as RepaintRequest[]).slice(0, 2) : [];
  let costUsd = 0;
  let provider = "none";
  if (jobs.length) {
    const notes: string[] = [];
    if (!repaintOn()) notes.push("Repainting pictures isn't switched on yet, so the picture stayed as it is.");
    else {
      // Lettering must be described by the words in the uploaded artwork, not the seller's new words.
      const tpl = next.source ? await db.posterTemplate.findUnique({ where: { id: next.source }, select: { layers: true } }) : null;
      const original = tpl ? parseDoc(tpl.layers).layers : [];
      const size = isSize(input.size) ? input.size : next.size;
      const paid = mayUsePaidModels(user, bal);
      for (const j of jobs) {
        const oldText = j.kind === "lettering" ? j.layers.map((id) => original.find((l) => l.id === id)).flatMap((l) => (l?.type === "text" ? [l.text] : [])).join(" ") : undefined;
        const res = await runRepaint(user.id, next, size, { ...j, oldText, newText: j.newText || undefined }, { paid });
        costUsd += res.costUsd;
        if (!res.ok) { notes.push(res.reason); continue; }
        next = res.doc; applied++; provider = res.provider;
      }
    }
    // A failed repaint must never be reported as done: if nothing else changed, the notes are the whole reply.
    if (notes.length) reply = out.applied || applied > out.applied ? `${reply} ${notes.join(" ")}`.trim() : notes.join(" ");
  }
  // One credit per change request, only when something actually changed. Paid-model spend on rejected
  // attempts is still recorded (as cost, not as a credit) so the margins in admin are honest.
  if (applied > 0) await spendCredit(user, { note: `edit: ${request}`, costUsd, provider });
  else if (costUsd > 0) await db.posterCredit.create({ data: { userId: user.id, kind: "cost", amount: 0, costUsd, provider: "rejected", note: `edit: ${request}`.slice(0, 200) } });
  return { ...r, left, data: { doc: next, reply, applied, creditsLeft: bal.left - (applied > 0 ? 1 : 0) } };
}

/** Saves a finished poster so it has a stable image URL (Boost ad image, sharing). */
export async function savePoster(input: { doc: unknown; size: string; caption: string; templateId?: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const user = await requireUser();
  const doc = normalizeDoc(input.doc);
  const p = await db.poster.create({ data: { userId: user.id, doc: JSON.stringify(doc), size: isSize(input.size) ? input.size : doc.size, caption: String(input.caption ?? "").slice(0, 2000), templateId: input.templateId ?? null } });
  return { ok: true, id: p.id };
}

/* ── Premium AI redesign (the poster-maker engine): remakes the original uploaded design for the seller. ── */

type PremiumOut = { ok: true; id: string; image: string; creditsLeft: number } | { ok: false; error: string; upgrade?: boolean };
type PremiumUser = Awaited<ReturnType<typeof requireUser>>;

/** Checks an AI redesign can run (plan, credits, switched on), then returns the work to do. */
async function prepPremium(user: PremiumUser, input: { templateId: string; linkId: string; brief: string; price?: string; photoId?: string | null }): Promise<{ ok: false; error: string; upgrade?: boolean } | { ok: true; run: () => Promise<PremiumOut> }> {
  if (!(await featureFor("posters", user))) return { ok: false, error: SOON };
  const { premiumCreate, premiumOn, PREMIUM_COST } = await import("@/lib/posters/premium");
  if (!(await premiumOn())) return { ok: false, error: "AI redesign isn't switched on yet." };
  const { hasProPosters } = await import("@/lib/plans");
  if (!hasProPosters(user) && user.role !== "admin") return { ok: false, error: "The AI redesign is part of Pro. Upgrade to remake any library design for your business.", upgrade: true };
  const bal = await creditBalance(user);
  if (bal.left < PREMIUM_COST) return { ok: false, error: `An AI redesign uses ${PREMIUM_COST} poster credits and you have ${bal.left}. Get a pack to continue.`, upgrade: true };
  const link = await db.link.findFirst({ where: { id: String(input.linkId), userId: user.id }, select: { id: true } });
  const brief = String(input.brief ?? "").trim().slice(0, 600);
  const price = String(input.price ?? "").trim().slice(0, 40);
  if (!brief) return { ok: false, error: "Tell us what the poster is for." };
  const tier = await premiumTierFor(user);
  return { ok: true, run: async () => {
    const r = await premiumCreate({ userId: user.id, templateId: String(input.templateId), linkId: link?.id, prompt: price ? `${brief}. Price: ${price}.` : brief, productPhotoId: input.photoId ?? null, tier });
    if (!r.ok) return r;
    // Charged only after it worked: one credit row per credit, carrying the real AI cost on the first.
    for (let i = 0; i < PREMIUM_COST; i++) await spendCredit(user, { note: `premium: ${brief}`, costUsd: i === 0 ? r.costUsd : 0, provider: "premium" });
    await db.posterTemplate.update({ where: { id: String(input.templateId) }, data: { uses: { increment: 1 } }, select: { id: true } }).catch(() => null);
    return { ok: true, id: r.id, image: r.image, creditsLeft: bal.left - PREMIUM_COST };
  } };
}

async function prepPremiumEdit(user: PremiumUser, input: { id: string; request: string; box?: number[] | null }): Promise<{ ok: false; error: string; upgrade?: boolean } | { ok: true; run: () => Promise<PremiumOut> }> {
  const { premiumEdit, PREMIUM_EDIT_COST } = await import("@/lib/posters/premium");
  const bal = await creditBalance(user);
  if (bal.left < PREMIUM_EDIT_COST) return { ok: false, error: NO_CREDITS, upgrade: true };
  const request = String(input.request ?? "").trim().slice(0, 400);
  if (!request) return { ok: false, error: input.box ? "Say what should change in the spot you marked." : "Say what you'd like to change." };
  // A marked spot (ymin, xmin, ymax, xmax on a 0–1000 grid): only that area changes.
  const { cleanBox } = await import("@/lib/posters/design-map");
  const box = input.box ? cleanBox(input.box) : null;
  if (input.box && !box) return { ok: false, error: "That spot is too small. Drag a bigger box over what you want changed." };
  const tier = await premiumTierFor(user);
  return { ok: true, run: async () => {
    const r = await premiumEdit({ userId: user.id, generationId: String(input.id), instruction: request, tier, box });
    if (!r.ok) return r;
    await spendCredit(user, { note: `premium edit${box ? " (marked spot)" : ""}: ${request}`, costUsd: r.costUsd, provider: "premium" });
    return { ok: true, id: r.id, image: r.image, creditsLeft: bal.left - PREMIUM_EDIT_COST };
  } };
}

export async function aiPosterPremium(input: { templateId: string; linkId: string; brief: string; price?: string; photoId?: string | null }): Promise<PremiumOut> {
  const user = await requireUser();
  const p = await prepPremium(user, input);
  return p.ok ? p.run() : p;
}

export async function aiPosterPremiumEdit(input: { id: string; request: string; box?: number[] | null }): Promise<PremiumOut> {
  const user = await requireUser();
  const p = await prepPremiumEdit(user, input);
  return p.ok ? p.run() : p;
}

/**
 * Background versions: start the AI redesign (or a change) and return at once; the page polls
 * aiJobStatus(). A slow Google day can't hit Vercel's time limit on the seller's screen, and every
 * step is in Admin → Logs under the job's id.
 */
async function startJob(user: PremiumUser, kind: "premium" | "premium-edit", prep: { ok: false; error: string; upgrade?: boolean } | { ok: true; run: () => Promise<PremiumOut> }): Promise<{ ok: true; jobId: string } | { ok: false; error: string; upgrade?: boolean }> {
  if (!prep.ok) return prep;
  const job = await db.aiJob.create({ data: { userId: user.id, kind }, select: { id: true } });
  const { after } = await import("next/server");
  const { errInfo, log, withJob } = await import("@/lib/syslog");
  after(() => withJob(job.id, async () => {
    try {
      const r = await prep.run();
      await db.aiJob.update({ where: { id: job.id }, data: r.ok ? { status: "ready", result: JSON.stringify({ id: r.id, image: r.image, creditsLeft: r.creditsLeft }) } : { status: "failed", error: r.error, upgrade: !!r.upgrade } });
    } catch (e) {
      log("premium", "error", "background job crashed", { error: errInfo(e) });
      await db.aiJob.update({ where: { id: job.id }, data: { status: "failed", error: "The AI couldn't finish this one. Nothing was charged; try again in a moment." } }).catch(() => null);
    }
  }));
  return { ok: true, jobId: job.id };
}

export async function aiPosterPremiumStart(input: { templateId: string; linkId: string; brief: string; price?: string; photoId?: string | null }) {
  const user = await requireUser();
  return startJob(user, "premium", await prepPremium(user, input));
}

export async function aiPosterPremiumEditStart(input: { id: string; request: string; box?: number[] | null }) {
  const user = await requireUser();
  return startJob(user, "premium-edit", await prepPremiumEdit(user, input));
}

/** Undo the last change to an AI poster: back one version. Free. */
export async function aiPosterPremiumUndo(input: { id: string }): Promise<{ ok: true; image: string; canUndo: boolean } | { ok: false; error: string }> {
  const user = await requireUser();
  const { premiumUndo } = await import("@/lib/posters/premium");
  const r = await premiumUndo({ userId: user.id, generationId: String(input.id) });
  return r.ok ? { ok: true, image: r.image, canUndo: r.canUndo } : r;
}

/** The old design's logo still showing on this AI poster, if any (free check, no AI). */
export async function aiPosterLeftovers(input: { id: string }) {
  const user = await requireUser();
  const { premiumLeftovers } = await import("@/lib/posters/premium");
  return premiumLeftovers({ userId: user.id, generationId: String(input.id) }).catch(() => []);
}

/** Removes a leftover old logo in the background (free: the AI should have removed it). Poll aiJobStatus. */
export async function aiPosterRemoveLeftoverStart(input: { id: string; index: number }) {
  const user = await requireUser();
  const tier = await premiumTierFor(user);
  const bal = await creditBalance(user);
  return startJob(user, "premium-edit", { ok: true, run: async () => {
    const { premiumRemoveLeftover } = await import("@/lib/posters/premium");
    const r = await premiumRemoveLeftover({ userId: user.id, generationId: String(input.id), index: Number(input.index) || 0, tier });
    if (!r.ok) return r;
    const { log } = await import("@/lib/syslog");
    log("premium", "info", "old logo removed (free for the seller)", { costUsd: r.costUsd });
    return { ok: true, id: r.id, image: r.image, creditsLeft: bal.left };
  } });
}

export async function aiPosterPremiumCanUndo(input: { id: string }) {
  const user = await requireUser();
  const { premiumCanUndo } = await import("@/lib/posters/premium");
  return premiumCanUndo({ userId: user.id, generationId: String(input.id) });
}

/** Progress of a background AI job. One still running after 5½ minutes was cut off by the time limit. */
export async function aiJobStatus(jobId: string): Promise<{ status: "working" } | ({ status: "done" } & PremiumOut)> {
  const user = await requireUser();
  const j = await db.aiJob.findFirst({ where: { id: String(jobId), userId: user.id } });
  if (!j) return { status: "done", ok: false, error: "That job wasn't found." };
  if (j.status === "working") {
    if (Date.now() - j.createdAt.getTime() < 330_000) return { status: "working" };
    const error = "This took too long and was stopped (Google may be busy). Nothing was charged; try again in a few minutes.";
    await db.aiJob.update({ where: { id: j.id }, data: { status: "failed", error } });
    const { log, withJob } = await import("@/lib/syslog");
    await withJob(j.id, async () => log("premium", "error", "stopped by the time limit (no result after 5½ min)", { kind: j.kind }));
    return { status: "done", ok: false, error };
  }
  if (j.status === "failed") return { status: "done", ok: false, error: j.error, upgrade: j.upgrade };
  const r = JSON.parse(j.result) as { id: string; image: string; creditsLeft: number };
  return { status: "done", ok: true, ...r };
}

/* ── Poster library: free matching and browsing (no AI); the AI only runs on the design the seller picks. ── */
async function libraryUser() {
  const user = await requireUser();
  return (await featureFor("posters", user)) ? user : null;
}

/** The 3 library designs that best fit the seller's description and business category. Free. */
export async function libraryPicks(input: { brief: string; linkId?: string }) {
  const user = await libraryUser();
  if (!user) return [];
  const { topPicks } = await import("@/lib/posters/library");
  const { CATEGORIES } = await import("@/lib/posters/schema");
  const link = await db.link.findFirst({ where: { userId: user.id, ...(input.linkId ? { id: input.linkId } : {}) }, select: { category: true }, orderBy: { createdAt: "asc" } });
  const cat = link && (CATEGORIES as readonly string[]).includes(link.category) ? link.category : null;
  const { premiumOn } = await import("@/lib/posters/premium");
  return topPicks(String(input.brief ?? "").slice(0, 600), cat, 3, await premiumOn());
}

/** Browse the whole library: newest and most used first, with a category and search words. Free. */
export async function libraryBrowse(input: { category?: string; q?: string; skip?: number }) {
  const user = await libraryUser();
  if (!user) return { items: [], total: 0 };
  const { browse } = await import("@/lib/posters/library");
  const { premiumOn } = await import("@/lib/posters/premium");
  return browse({ category: input.category, q: String(input.q ?? "").slice(0, 80), skip: Math.max(0, Number(input.skip) || 0), take: 24, withLibrary: await premiumOn() });
}

/* ── Signature designs: Knotfy's own elegant design, made with the seller's brand. 1 credit; changes 1 each. ── */
type SigResult = { ok: true; id: string; image: string; creditsLeft: number; reply?: string } | { ok: false; error: string; upgrade?: boolean };

export async function aiSignatureMake(fd: FormData): Promise<SigResult> {
  const user = await requireUser();
  if (!(await featureFor("posters", user))) return { ok: false, error: SOON };
  const bal = await creditBalance(user);
  if (bal.left <= 0) return { ok: false, error: NO_CREDITS, upgrade: true };
  const s = await posterSetup(user.id, fd);
  if (!s) return { ok: false, error: "Create a link first." };
  const brief = String(fd.get("brief") ?? "").trim().slice(0, 600);
  if (!brief) return { ok: false, error: "Tell us what the poster is for." };
  const { makeSignature } = await import("@/lib/posters/signature");
  const r = await makeSignature({
    userId: user.id, signatureId: String(fd.get("signature") ?? ""), linkId: s.link.id, url: s.url, brief,
    price: formatPrice(String(fd.get("price") ?? ""), s.b.currency), oldPrice: formatPrice(String(fd.get("oldPrice") ?? ""), s.b.currency),
    lang: fd.get("lang") === "pidgin" ? "pidgin" : "english", photoIds: s.photos.slice(0, 2),
  });
  if (!r.ok) return r;
  await spendCredit(user, { note: `signature: ${brief}` });
  return { ok: true, id: r.id, image: r.image, creditsLeft: bal.left - 1 };
}

export async function aiSignatureEdit(input: { id: string; request: string }): Promise<SigResult> {
  const user = await requireUser();
  if (!(await featureFor("posters", user))) return { ok: false, error: SOON };
  const bal = await creditBalance(user);
  if (bal.left <= 0) return { ok: false, error: NO_CREDITS, upgrade: true };
  const request = String(input.request ?? "").trim().slice(0, 400);
  if (!request) return { ok: false, error: "Say what you'd like to change." };
  const { editSignature } = await import("@/lib/posters/signature");
  const r = await editSignature({ userId: user.id, id: String(input.id), request });
  if (!r.ok) return r;
  await spendCredit(user, { note: `signature edit: ${request}` });
  return { ok: true, id: r.id, image: r.image, creditsLeft: bal.left - 1, reply: r.reply };
}

/** "Design 3 posters": three Signature posters in different layouts and colours. 1 credit for all three. */
export async function aiSignatureThree(fd: FormData): Promise<{ ok: true; items: { id: string; image: string }[]; caption: string; creditsLeft: number } | { ok: false; error: string; upgrade?: boolean }> {
  const user = await requireUser();
  if (!(await featureFor("posters", user))) return { ok: false, error: SOON };
  const bal = await creditBalance(user);
  if (bal.left <= 0) return { ok: false, error: NO_CREDITS, upgrade: true };
  const s = await posterSetup(user.id, fd);
  if (!s) return { ok: false, error: "Create a link first." };
  const brief = String(fd.get("brief") ?? "").trim().slice(0, 600);
  if (!brief) return { ok: false, error: "Tell us what the poster is for." };
  const { makeSignatureSet } = await import("@/lib/posters/signature");
  const r = await makeSignatureSet({
    userId: user.id, linkId: s.link.id, url: s.url, brief,
    price: formatPrice(String(fd.get("price") ?? ""), s.b.currency), oldPrice: formatPrice(String(fd.get("oldPrice") ?? ""), s.b.currency),
    lang: fd.get("lang") === "pidgin" ? "pidgin" : "english", photoIds: s.photos.slice(0, 2),
  });
  if (!r.ok) return r;
  await spendCredit(user, { note: `design 3: ${brief}` });
  return { ok: true, items: r.items, caption: r.caption, creditsLeft: bal.left - 1 };
}

/** Which AI redesign painter a seller gets: Business → GPT Image, everyone else with access → Gemini Flash-Lite. */
async function premiumTierFor(user: Parameters<typeof creditBalance>[0]): Promise<"pro" | "business"> {
  const { access } = await import("@/lib/plans");
  return access(user).tier === "business" ? "business" : "pro";
}
