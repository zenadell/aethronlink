import "server-only";
import sharp from "sharp";
import { db } from "../db";
import { runStrictSurgicalRevision, runSystemControlledPosterPipeline } from "./engine/poster-engine";
import { flush, forget, imageUrl, prime, setOwner, templateUrl } from "./engine/storage";
import { errInfo, log } from "../syslog";
import { applyDesignMap, designMap, savedDesignMap, stillThere, type Box, type DesignMap } from "./design-map";
import type { LearnedBrandProfile, PosterGenerationRecord, PosterTemplate, TemplateBlueprint } from "./engine/types";

/**
 * Premium AI redesign: the standalone poster-maker engine, run inside Knotfy. It takes an uploaded
 * template's ORIGINAL design and remakes it for the seller (their words, logo, product photo, link),
 * with a planner, the image model, a visual QA check and retries, and pixel-locking for edits.
 * Images and records live in the database (see engine/storage.ts). Paid models (Gemini, GPT Image).
 */

export const PREMIUM_COST = 2; // poster credits for a new premium poster
export const PREMIUM_EDIT_COST = 1; // per change asked for afterwards
/** The AI redesign can run when there's a Gemini key (Admin → AI keys, or the Vercel setting). */
export const premiumOn = async () => {
  const k = await import("../ai-keys");
  // GPT plans, checks and paints with the OpenAI key; with Gemini chosen, the Gemini key pool plans and checks.
  return (await k.plannerProvider()) === "gpt" ? !!process.env.OPENAI_API_KEY : k.geminiAvailable();
};

/**
 * One painter per plan, in one go: Pro uses GPT Image 2.6 Flare (fast); Business uses GPT Image 2.6
 * Sunburst for new posters (best text) and Flare for changes. Reading the design, planning and the
 * quality check use GPT too (or Gemini, if chosen in Admin → AI keys).
 */
export type PremiumTier = "pro" | "business";

/** The painter must never keep the template's own brand: its logo, icon and name are replaced. */
const brandRule = (name: string, hasLogo: boolean) => `Remove the ORIGINAL brand completely: its logo, icon, monogram, emblem and name, wherever they appear. Do not draw any logo or icon for the new brand. Where the original brand name was, write "${name}" as plain text in the same style.${hasLogo ? " Keep the top-right corner clear and plain: the real logo is added there afterwards." : ""}`;

/**
 * The design's artwork stays as it is. Only the words, brand name, logo and contact change, unless the
 * seller chose one of their photos: then that photo takes the place of the main picture and nothing else.
 */
const keepArtwork = (withPhoto: boolean) => withPhoto
  ? "The seller chose their own photo: put it in place of the design's main subject picture only (same position, size, framing and lighting). Keep every other picture, object, decoration, background, colour and layout exactly as in the original."
  : "KEEP ALL THE ARTWORK EXACTLY AS IN THE ORIGINAL: every picture, person, object, product, decoration, background, colour and layout stays the same, in the same place. Do NOT add, remove or replace any picture or person, and do not invent a new main image. Change ONLY the words (headline, message, price, details), the brand name, the logo and the contact/link to fit the seller's request.";

/** Knotfy's mark (green circle, two linked squares), drawn sharp at any size from its vector shape. */
const knotfyMarkPng = (px: number) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 200 200"><circle cx="100" cy="100" r="100" fill="#00c46a"/><g transform="translate(43 43) scale(0.57)" fill="none"><rect x="28" y="28" width="98" height="98" rx="22" stroke="#06140c" stroke-width="26"/><rect x="74" y="74" width="98" height="98" rx="22" stroke="#06140c" stroke-width="26"/><path d="M104 74H148" stroke="#00c46a" stroke-width="40"/><path d="M100 74H152" stroke="#06140c" stroke-width="26"/><path d="M52 126H96" stroke="#00c46a" stroke-width="40"/><path d="M48 126H100" stroke="#06140c" stroke-width="26"/></g></svg>`)).png().toBuffer();
const PAINTER = {
  pro: { create: "gpt-image-2.6-flare", edit: "gpt-image-2.6-flare", retries: 0 },
  business: { create: "gpt-image-2.6-sunburst", edit: "gpt-image-2.6-flare", retries: 0 },
} as const;

const sniff = (b: Buffer) => (b[0] === 0x89 ? "image/png" : b[0] === 0x52 && b[8] === 0x57 ? "image/webp" : "image/jpeg");
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");

/** A placeholder blueprint makes the engine read the design itself on first use (then it's saved). */
const placeholder = (w: number, h: number): TemplateBlueprint => ({
  category: "general", originalTheme: "Uploaded Graphic Design Template", aspectRatio: "4:5", width: w, height: h,
  dominantPalette: [], visualStyleSummary: "", textSlots: [], immutableElements: [], graphicMotifNotes: "",
});

/** The design's original upload (what kept elements are put back from). */
async function sourceOf(templateId: string): Promise<Buffer | null> {
  const t = await db.posterTemplate.findUnique({ where: { id: templateId }, select: { sourceImage: true } });
  return t?.sourceImage ? Buffer.from(t.sourceImage) : null;
}

const spot = (b: Box) => `${Math.round((b[1] + b[3]) / 20)}% from the left, ${Math.round((b[0] + b[2]) / 20)}% from the top`;
/** What the painter is told about the elements our code protects. */
function mapRules(map: DesignMap, o: { screens: boolean }) {
  const keep = map.items.filter((i) => i.role === "keep");
  const screens = map.items.filter((i) => i.role === "screen");
  return [
    keep.length ? `These elements stay exactly as they are (same look, place and size; our system restores them from the original afterwards, so never paint over or replace them): ${keep.map((i) => `${i.label} (${spot(i.box)})`).join("; ")}.` : "",
    o.screens && screens.length ? `The design has ${screens.length === 1 ? "a device screen" : `${screens.length} device screens`} (${screens.map((i) => `${i.label}, ${spot(i.box)}`).join("; ")}). Leave what is on ${screens.length === 1 ? "it" : "them"} alone: our system puts the real Knotfy page there afterwards.` : "",
    o.screens ? "Never draw an app, website, profile page, shop page or phone interface anywhere, and never add a phone, laptop or screen that is not in the original design." : "",
  ].filter(Boolean).join("\n");
}

async function loadTemplate(templateId: string): Promise<PosterTemplate | null> {
  const t = await db.posterTemplate.findUnique({ where: { id: templateId }, select: { id: true, name: true, sourceImage: true, blueprint: true, createdAt: true } });
  if (!t?.sourceImage) return null;
  const buf = Buffer.from(t.sourceImage);
  const mime = sniff(buf);
  const meta = await sharp(buf).metadata();
  let blueprint: TemplateBlueprint | null = null;
  try { blueprint = t.blueprint ? (JSON.parse(t.blueprint) as TemplateBlueprint) : null; } catch { blueprint = null; }
  prime(templateUrl(t.id), { base64: buf.toString("base64"), mimeType: mime });
  return {
    id: templateUrl(t.id), title: t.name, designerCredit: "Knotfy library", sourcePlatform: "Custom Designer",
    imageUrl: templateUrl(t.id), mimeType: mime, createdAt: t.createdAt.toISOString(),
    blueprint: blueprint ?? placeholder(meta.width ?? 1080, meta.height ?? 1350),
  };
}

/** What the engine knows about the seller: built from their Knotfy profile (no website needed). */
async function brandFor(userId: string, linkId?: string): Promise<{ brand: LearnedBrandProfile; logo: string | null }> {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { links: { orderBy: { createdAt: "asc" } } } });
  const l = u.links.find((x) => x.id === linkId) ?? u.links[0];
  const logoRow = l ? await db.linkPhoto.findFirst({ where: { linkId: l.id, kind: "logo" }, select: { data: true } }) : null;
  const name = u.businessName || l?.title || u.name;
  const host = (process.env.NEXT_PUBLIC_APP_URL || "https://knotfy.com").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const link = l ? `${host}/${l.slug}` : host;
  const bio = l?.bio || "";
  return {
    brand: {
      websiteUrl: `https://${link}`, displayDomain: link, companyName: name, industry: l?.category || "retail",
      tagline: bio.split(/[.!?]/)[0]?.slice(0, 80) || `Chat ${name} on WhatsApp`, summary: bio || `${name} sells on WhatsApp.`,
      keyOfferings: [], valueProposition: [l?.deliveryAreas && `Delivery: ${l.deliveryAreas}`, l?.paymentMethods && `Pay: ${l.paymentMethods}`].filter(Boolean).join(". ") || bio,
      contactInfo: link, toneOfVoice: "Warm, confident, local", brandColors: [], learnedAt: new Date().toISOString(),
    },
    logo: logoRow?.data ? b64(logoRow.data) : null,
  };
}

export async function premiumCreate(p: { userId: string; templateId: string; prompt: string; linkId?: string; productPhotoId?: string | null; tier: PremiumTier }) {
  const t = Date.now();
  log("premium", "info", "AI redesign started", { tier: p.tier, painter: PAINTER[p.tier].create, templateId: p.templateId, withPhoto: !!p.productPhotoId });
  try {
    const r = await create(p);
    if (r.ok) log("premium", "info", "AI redesign finished", { qa: r.qa, costUsd: r.costUsd }, Date.now() - t);
    else log("premium", "error", "AI redesign failed", { reason: r.error }, Date.now() - t);
    return r;
  } catch (e) {
    log("premium", "error", "AI redesign crashed while setting up", { error: errInfo(e) }, Date.now() - t);
    return { ok: false as const, error: "The AI couldn't start this design. Nothing was charged; try again in a moment." };
  }
}

async function create(p: { userId: string; templateId: string; prompt: string; linkId?: string; productPhotoId?: string | null; tier: PremiumTier }) {
  const template = await loadTemplate(p.templateId);
  if (!template) return { ok: false as const, error: "This design can't be remade by the AI (no original image)." };
  const { brand, logo } = await brandFor(p.userId, p.linkId);
  const photo = p.productPhotoId ? await db.linkPhoto.findFirst({ where: { id: p.productPhotoId, link: { userId: p.userId } }, select: { data: true } }) : null;
  // Elements the design must keep are put back from the original by our code after painting.
  const src = await sourceOf(p.templateId);
  const map = src ? await designMap(p.templateId, src).catch(() => null) : null;
  const keepRules = map ? mapRules(map, { screens: false }) : "";
  setOwner(p.userId);
  try {
    const out = await runSystemControlledPosterPipeline({
      template,
      request: {
        // The seller's link is the only contact shown: the model must never invent a website or number.
        prompt: `${p.prompt}\nShow this exact link as the website/contact: ${brand.contactInfo}. Never invent any other website, domain, phone number or social handle.\n${brandRule(brand.companyName, !!logo)}\n${keepArtwork(!!photo)}${keepRules ? `\n${keepRules}` : ""}`, brandProfile: brand, imageModel: PAINTER[p.tier].create, imageSize: "1K", enableVisualQA: true, maxAutoRetries: PAINTER[p.tier].retries, painterRule: keepArtwork(!!photo),
        ...(map && src && map.items.length ? { finishImage: async (painted: Buffer) => (await applyDesignMap({ painted, design: src, map, screens: false })).image } : {}),
        ...(photo ? { referenceAssetBase64: b64(photo.data), referenceAssetMimeType: "image/jpeg", referenceAssetLabel: "photo chosen by the seller (it replaces ONLY the design's main subject picture)" } : {}),
        ...(logo ? { brandLogoBase64: logo, brandLogoMimeType: "image/jpeg" } : {}),
      },
    });
    const { costUsd } = await flush(p.userId);
    const rec = out.record;
    const imageId = rec.outputImageUrl.replace(/^\/api\/poster-ai\//, "");
    await db.posterAiGeneration.create({ data: { id: rec.id, userId: p.userId, templateId: p.templateId, imageId, record: JSON.stringify(rec), costUsd } });
    return { ok: true as const, id: rec.id, image: imageUrl(imageId), costUsd, qa: rec.qaReport?.overallScore ?? null };
  } catch (e) {
    log("premium", "error", "engine failed", { error: errInfo(e) });
    await flush(p.userId).catch(() => null);
    return { ok: false as const, error: "The AI couldn't finish this design. Nothing was charged; try again in a moment." };
  } finally {
    setOwner(null);
    forget([templateUrl(p.templateId)]);
  }
}

export async function premiumEdit(p: { userId: string; generationId: string; instruction: string; tier: PremiumTier; box?: Box | null }) {
  const t = Date.now();
  log("premium", "info", "AI change started", { tier: p.tier, painter: PAINTER[p.tier].edit, request: p.instruction.slice(0, 120), box: p.box ?? null });
  const r = await editInner(p);
  log("premium", r.ok ? "info" : "error", r.ok ? "AI change finished" : "AI change failed", r.ok ? { costUsd: r.costUsd } : { reason: r.error }, Date.now() - t);
  return r;
}

async function editInner(p: { userId: string; generationId: string; instruction: string; tier: PremiumTier; box?: Box | null }) {
  const g = await db.posterAiGeneration.findFirst({ where: { id: p.generationId, userId: p.userId } });
  if (!g) return { ok: false as const, error: "That poster wasn't found." };
  const template = await loadTemplate(g.templateId);
  const img = await db.posterAiImage.findUnique({ where: { id: g.imageId } });
  if (!template || !img) return { ok: false as const, error: "That poster can't be changed any more." };
  const record = JSON.parse(g.record) as PosterGenerationRecord;
  prime(imageUrl(img.id), { base64: b64(img.data), mimeType: img.mime });
  setOwner(p.userId);
  try {
    // A spot the seller marked: only that area may change; our code pastes everything else back pixel for pixel.
    const out = await runStrictSurgicalRevision(p.box
      ? { template, record, imageModel: PAINTER[p.tier].edit, userDrawnBox: p.box, instruction: `${p.instruction}\nChange ONLY what is inside the marked area. Keep everything else exactly as it is.` }
      : { template, record, instruction: p.instruction, imageModel: PAINTER[p.tier].edit });
    const { costUsd } = await flush(p.userId);
    const rec = out.record;
    const imageId = rec.outputImageUrl.replace(/^\/api\/poster-ai\//, "");
    await db.posterAiGeneration.update({ where: { id: g.id }, data: { imageId, record: JSON.stringify(rec), costUsd: g.costUsd + costUsd } });
    return { ok: true as const, id: g.id, image: imageUrl(imageId), costUsd };
  } catch (e) {
    log("premium", "error", "engine failed on a change", { error: errInfo(e) });
    await flush(p.userId).catch(() => null);
    return { ok: false as const, error: "The AI couldn't make that change cleanly. Nothing was charged; try saying it another way." };
  } finally {
    setOwner(null);
    forget([templateUrl(g.templateId), imageUrl(img.id)]);
  }
}

/** Undo: the seller's AI poster goes back one version (free; no painter). Returns the image now shown. */
export async function premiumUndo(p: { userId: string; generationId: string }) {
  const g = await db.posterAiGeneration.findFirst({ where: { id: p.generationId, userId: p.userId } });
  if (!g) return { ok: false as const, error: "That poster wasn't found." };
  const rec = JSON.parse(g.record) as PosterGenerationRecord;
  const revs = [...(rec.revisions ?? [])].sort((a, b) => a.version - b.version);
  const at = revs.findIndex((r) => r.imageUrl === rec.outputImageUrl);
  const prev = at > 0 ? revs[at - 1] : null;
  if (!prev) return { ok: false as const, error: "This is the first version; there's nothing to undo." };
  // The undone version leaves the history, so a later change and its undo come back here, never to it.
  rec.revisions = revs.slice(0, at); rec.outputImageUrl = prev.imageUrl; rec.currentVersion = prev.version;
  const imageId = prev.imageUrl.replace(/^\/api\/poster-ai\//, "");
  await db.posterAiGeneration.update({ where: { id: g.id }, data: { imageId, record: JSON.stringify(rec) } });
  return { ok: true as const, id: g.id, image: imageUrl(imageId), canUndo: at - 1 > 0 };
}

/**
 * The old design's logo still on the seller's poster (the painter was told to remove it but didn't).
 * Compares each logo area of the design's saved map with the poster now; no AI, no cost.
 */
export async function premiumLeftovers(p: { userId: string; generationId: string }): Promise<{ label: string; box: Box }[]> {
  const g = await db.posterAiGeneration.findFirst({ where: { id: p.generationId, userId: p.userId }, select: { templateId: true, imageId: true } });
  if (!g) return [];
  const map = await savedDesignMap(g.templateId);
  const logos = map?.items.filter((i) => i.role === "logo") ?? [];
  if (!logos.length) return [];
  const [src, img] = await Promise.all([sourceOf(g.templateId), db.posterAiImage.findUnique({ where: { id: g.imageId }, select: { data: true } })]);
  if (!src || !img) return [];
  const current = Buffer.from(img.data);
  const out: { label: string; box: Box }[] = [];
  for (const it of logos) if (await stillThere({ current, design: src, box: it.box }).catch(() => false)) out.push({ label: it.label, box: it.box });
  return out;
}

const REMOVE_LOGO = "Remove the old logo, icon or brand mark inside the marked area completely.";
/** Removes a leftover old logo from the marked area only. Free for the seller: it's the engine's miss, not their change. */
export async function premiumRemoveLeftover(p: { userId: string; generationId: string; index: number; tier: PremiumTier }) {
  const left = await premiumLeftovers(p);
  const it = left[p.index];
  if (!it) return { ok: false as const, error: "That old logo is already gone." };
  const g = await db.posterAiGeneration.findFirst({ where: { id: p.generationId, userId: p.userId }, select: { record: true } });
  const tries = g ? ((JSON.parse(g.record) as PosterGenerationRecord).revisions ?? []).filter((r) => r.instruction.startsWith(REMOVE_LOGO)).length : 0;
  if (tries >= 2) return { ok: false as const, error: "The AI couldn't remove it after two tries. Use \"Just one spot\", mark the logo and say \"remove this\"." };
  // A little room around it, so no edge of the old mark is left behind.
  const pad = 12, b = it.box;
  const box: Box = [Math.max(0, b[0] - pad), Math.max(0, b[1] - pad), Math.min(1000, b[2] + pad), Math.min(1000, b[3] + pad)];
  return premiumEdit({ userId: p.userId, generationId: p.generationId, tier: p.tier, box,
    instruction: `${REMOVE_LOGO} Fill the area with the surrounding background so it looks like nothing was ever there. Do not draw any new logo, text or object.` });
}

/** Whether the poster has an earlier version to go back to. */
export async function premiumCanUndo(p: { userId: string; generationId: string }) {
  const g = await db.posterAiGeneration.findFirst({ where: { id: p.generationId, userId: p.userId }, select: { record: true } });
  if (!g) return false;
  try {
    const rec = JSON.parse(g.record) as PosterGenerationRecord;
    return [...(rec.revisions ?? [])].sort((a, b) => a.version - b.version).findIndex((r) => r.imageUrl === rec.outputImageUrl) > 0;
  } catch { return false; }
}

/* ── Showcase (Admin → Posters → Showcase): a library design remade for Knotfy itself, for the upgrade pop-up ── */

const KNOTFY_BRAND = (): LearnedBrandProfile => ({
  websiteUrl: "https://knotfy.com", displayDomain: "knotfy.com", companyName: "Knotfy", industry: "Software for small businesses that sell on WhatsApp",
  tagline: "Sell more on WhatsApp", summary: "Knotfy gives WhatsApp sellers a professional link, a business page buyers trust, sales tracking and an AI assistant that makes their posters.",
  keyOfferings: ["Professional WhatsApp link", "Business page buyers trust", "AI assistant", "Sales tracking"], valueProposition: "Look professional, sell more, see what works.",
  contactInfo: "knotfy.com", toneOfVoice: "Confident, warm, premium", brandColors: ["#00c46a", "#06140c"], learnedAt: new Date().toISOString(),
});

/** Runs the full engine on a library design with Knotfy's brand. Any phone or laptop screen gets the Knotfy app. */
export async function knotfyShowcase(p: { userId: string; templateId: string; note: string; painter: "gpt-image-2.6-sunburst" | "gemini-3.1-flash-lite-image" }) {
  const t = Date.now();
  log("showcase", "info", "showcase started", { painter: p.painter, templateId: p.templateId, note: p.note.slice(0, 120) });
  const r = await showcaseInner(p);
  log("showcase", r.ok ? "info" : "error", r.ok ? "showcase painted" : "showcase failed", r.ok ? { costUsd: r.costUsd } : { reason: r.error }, Date.now() - t);
  return r;
}

async function showcaseInner(p: { userId: string; templateId: string; note: string; painter: "gpt-image-2.6-sunburst" | "gemini-3.1-flash-lite-image" }) {
  const template = await loadTemplate(p.templateId).catch(() => null);
  const src = await sourceOf(p.templateId);
  if (!template || !src) return { ok: false as const, error: "That design can't be remade (no original image)." };
  // The map says which elements stay as they are and where the real screens are. The painter never
  // gets the Knotfy screenshot: our code draws it into the screens afterwards, so it can't land on
  // a clock, a tick box or anything else.
  const map = await designMap(p.templateId, src);
  const logo = await knotfyMarkPng(512);
  setOwner(p.userId);
  try {
    const out = await runSystemControlledPosterPipeline({
      template,
      request: {
        prompt: `An ad for Knotfy, the WhatsApp selling platform for small businesses. ${p.note.trim() || "Main message: 'Sell more on WhatsApp'. Mention the one Knotfy link: a professional page with the seller's products, every social and a WhatsApp order button."}
${mapRules(map, { screens: true })}
Never show a seller's shop or profile page (no bags, no shop names, no sample products). Keep every person, object and its position exactly as in the original design.
${brandRule("knotfy", true)}
Colours: Knotfy green (#00c46a), white and near-black only. No gold, yellow, orange or brown accents, buttons or panels anywhere in the poster.
Show this exact website: knotfy.com. Replace any phone number with the website. Never invent any other website, phone number, social handle, price or statistic.
Every poster carries the real Knotfy logo: our system adds it in the top-right corner afterwards, so keep that corner clear and never draw a logo, logo badge or icon yourself, anywhere.
Where the original shows a social handle next to social icons, write knotfy.com there. Where it shows a phone number, write "Start free today" instead (if knotfy.com is already in the footer). Never leave icons with nothing next to them.
Each line says something different: keep every line's role and rough length from the original (greeting, message, thank-you line, footer), and never repeat the same message in two places.`,
        // One attempt (still quality-checked) keeps the run well inside Vercel's time limit; Generate again for another.
        brandProfile: KNOTFY_BRAND(), imageModel: p.painter, imageSize: "1K", enableVisualQA: true, maxAutoRetries: 0,
        painterRule: "Never draw an app, website, profile page or phone interface. Device screens keep what they show now. Every clock, watch, box, tick, icon, badge, 3D shape, card and sign keeps exactly its original look and content.",
        brandLogoBase64: logo.toString("base64"), brandLogoMimeType: "image/png",
        finishImage: async (painted) => {
          const r = await applyDesignMap({ painted, design: src, map, screens: true });
          if (r.report.length) log("showcase", "info", "finished by our code", { steps: r.report });
          return r.image;
        },
      },
    });
    const { costUsd } = await flush(p.userId);
    const rec = out.record;
    const imageId = rec.outputImageUrl.replace(/^\/api\/poster-ai\//, "");
    // Saved so the admin can fix single areas later without repainting the whole poster.
    await db.posterAiGeneration.create({ data: { id: rec.id, userId: p.userId, templateId: p.templateId, imageId, record: JSON.stringify(rec), costUsd } });
    return { ok: true as const, imageId, generationId: rec.id, costUsd };
  } catch (e) {
    log("showcase", "error", "engine failed", { error: errInfo(e) });
    await flush(p.userId).catch(() => null);
    const s = (e as { status?: number }).status;
    return { ok: false as const, error: s === 429 ? "Google's daily limit for your Gemini keys is used up. Add another key in Admin → AI keys, or try again tomorrow." : s === 402 || s === 403 ? "Your Gemini keys are out of credit. Add a key in Admin → AI keys." : s === 503 ? "Google is very busy right now. Try again in a few minutes." : "The engine couldn't finish this one. Try again, or pick another design." };
  } finally {
    setOwner(null);
    forget([templateUrl(p.templateId)]);
  }
}

/**
 * Admin → Showcase → Fix: changes ONE area the admin drew on the poster, with the painter, and
 * nothing else. The painted result is cut to that area by our code and laid onto the current
 * poster, so every pixel outside the box stays exactly as it was (no drift, however many fixes).
 */
export async function showcaseAreaFix(p: { userId: string; generationId: string; box: Box; instruction: string; painter: "gpt-image-2.6-sunburst" | "gemini-3.1-flash-lite-image" }) {
  const g = await db.posterAiGeneration.findUnique({ where: { id: p.generationId } });
  if (!g) return { ok: false as const, error: "This poster has no saved engine record. Generate it again to fix single areas." };
  const template = await loadTemplate(g.templateId);
  const img = await db.posterAiImage.findUnique({ where: { id: g.imageId } });
  if (!template || !img) return { ok: false as const, error: "This poster can't be changed any more." };
  const record = JSON.parse(g.record) as PosterGenerationRecord;
  prime(imageUrl(img.id), { base64: b64(img.data), mimeType: img.mime });
  setOwner(p.userId);
  const t = Date.now();
  log("showcase", "info", "area fix started", { box: p.box, request: p.instruction.slice(0, 160) });
  try {
    const out = await runStrictSurgicalRevision({
      template, record, imageModel: p.painter, userDrawnBox: p.box,
      instruction: `${p.instruction}\nChange ONLY what is inside the marked area. Never draw an app, website, profile page or phone interface unless asked. Knotfy colours: green #00c46a, white, near-black.`,
    });
    const { costUsd } = await flush(p.userId);
    const rec = out.record;
    const imageId = rec.outputImageUrl.replace(/^\/api\/poster-ai\//, "");
    await db.posterAiGeneration.update({ where: { id: g.id }, data: { imageId, record: JSON.stringify(rec), costUsd: g.costUsd + costUsd } });
    log("showcase", "info", "area fix finished", { costUsd, qa: rec.qaReport?.overallScore ?? null }, Date.now() - t);
    return { ok: true as const, imageId, costUsd };
  } catch (e) {
    log("showcase", "error", "area fix failed", { error: errInfo(e) }, Date.now() - t);
    await flush(p.userId).catch(() => null);
    return { ok: false as const, error: "The painter couldn't make that change cleanly. Nothing on the poster changed; try saying it another way." };
  } finally {
    setOwner(null);
    forget([templateUrl(g.templateId), imageUrl(img.id)]);
  }
}

/** Adds a version made by our own code (no painter) to a poster's history and makes it current. */
export async function addOwnVersion(p: { userId: string; generationId: string; image: Buffer; note: string }) {
  const g = await db.posterAiGeneration.findUnique({ where: { id: p.generationId } });
  if (!g) throw new Error("no record");
  const id = (await db.posterAiImage.create({ data: { userId: p.userId, mime: "image/jpeg", data: new Uint8Array(p.image) }, select: { id: true } })).id;
  const rec = JSON.parse(g.record) as PosterGenerationRecord;
  const revs = rec.revisions?.length ? rec.revisions : [];
  const version = Math.max(0, ...revs.map((r) => r.version)) + 1;
  const url = imageUrl(id);
  rec.revisions = [...revs, { version, imageModel: rec.imageModel, instruction: p.note, summaryOfDiff: p.note, editScope: "PIXEL_LOCKED_LOCAL", changedSlotIds: [], addedElementIds: [], addedVisualOverrideIds: [], imageUrl: url, planSnapshot: rec.plan, attemptsUsed: 0, cost: { imageModelCostUsd: 0, orchestratorCostUsd: 0, totalCostUsd: 0, currency: "USD" }, createdAt: new Date().toISOString() }];
  rec.outputImageUrl = url;
  rec.currentVersion = version;
  await db.posterAiGeneration.update({ where: { id: g.id }, data: { imageId: id, record: JSON.stringify(rec) } });
  return id;
}
