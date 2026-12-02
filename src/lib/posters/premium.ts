import "server-only";
import sharp from "sharp";
import { db } from "../db";
import { runStrictSurgicalRevision, runSystemControlledPosterPipeline } from "./engine/poster-engine";
import { flush, forget, imageUrl, prime, setOwner, templateUrl } from "./engine/storage";
import { errInfo, log } from "../syslog";
import { z } from "zod";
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
  setOwner(p.userId);
  try {
    const out = await runSystemControlledPosterPipeline({
      template,
      request: {
        // The seller's link is the only contact shown: the model must never invent a website or number.
        prompt: `${p.prompt}\nShow this exact link as the website/contact: ${brand.contactInfo}. Never invent any other website, domain, phone number or social handle.\n${brandRule(brand.companyName, !!logo)}\n${keepArtwork(!!photo)}`, brandProfile: brand, imageModel: PAINTER[p.tier].create, imageSize: "1K", enableVisualQA: true, maxAutoRetries: PAINTER[p.tier].retries, painterRule: keepArtwork(!!photo),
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

export async function premiumEdit(p: { userId: string; generationId: string; instruction: string; tier: PremiumTier }) {
  const t = Date.now();
  log("premium", "info", "AI change started", { tier: p.tier, painter: PAINTER[p.tier].edit, request: p.instruction.slice(0, 120) });
  const r = await editInner(p);
  log("premium", r.ok ? "info" : "error", r.ok ? "AI change finished" : "AI change failed", r.ok ? { costUsd: r.costUsd } : { reason: r.error }, Date.now() - t);
  return r;
}

async function editInner(p: { userId: string; generationId: string; instruction: string; tier: PremiumTier }) {
  const g = await db.posterAiGeneration.findFirst({ where: { id: p.generationId, userId: p.userId } });
  if (!g) return { ok: false as const, error: "That poster wasn't found." };
  const template = await loadTemplate(g.templateId);
  const img = await db.posterAiImage.findUnique({ where: { id: g.imageId } });
  if (!template || !img) return { ok: false as const, error: "That poster can't be changed any more." };
  const record = JSON.parse(g.record) as PosterGenerationRecord;
  prime(imageUrl(img.id), { base64: b64(img.data), mimeType: img.mime });
  setOwner(p.userId);
  try {
    const out = await runStrictSurgicalRevision({ template, record, instruction: p.instruction, imageModel: PAINTER[p.tier].edit });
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

/* ── Showcase (Admin → Posters → Showcase): a library design remade for Knotfy itself, for the upgrade pop-up ── */

const KNOTFY_BRAND = (): LearnedBrandProfile => ({
  websiteUrl: "https://knotfy.com", displayDomain: "knotfy.com", companyName: "Knotfy", industry: "Software for small businesses that sell on WhatsApp",
  tagline: "Sell more on WhatsApp", summary: "Knotfy gives WhatsApp sellers a professional link, a business page buyers trust, sales tracking and an AI assistant that makes posters and replies to buyers.",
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

/**
 * Does this design have a real device screen (phone, tablet, laptop, monitor) showing an app or website?
 * Asked once per design and remembered. When the answer is no, the Knotfy screenshot is never sent to the
 * painter at all, so it can't end up on a clock, a box or any other object.
 */
async function hasDeviceScreen(templateId: string): Promise<boolean> {
  const key = `poster:screen:${templateId}`;
  const saved = await db.setting.findUnique({ where: { key } }).catch(() => null);
  if (saved) return saved.value === "yes";
  const t = await db.posterTemplate.findUnique({ where: { id: templateId }, select: { sourceImage: true } });
  if (!t?.sourceImage) return false;
  const small = await sharp(Buffer.from(t.sourceImage)).resize(768, 768, { fit: "inside" }).jpeg({ quality: 80 }).toBuffer();
  const { askJSON } = await import("../ai");
  const r = await askJSON(
    z.object({ deviceScreen: z.boolean(), what: z.string() }),
    "You inspect poster designs. Answer strictly.",
    { text: "Does this poster show a real electronic device (smartphone, tablet, laptop or computer monitor) whose SCREEN displays an app, website or user interface? Clocks, watches, round badges, boxes, cards, signs, frames, icons, 3D shapes and decorative panels are NOT device screens. If unsure, answer false. Reply with deviceScreen and, in 'what', name the device or say 'none'.", images: [`data:image/jpeg;base64,${small.toString("base64")}`] },
    { effort: "low", maxTokens: 200, name: "poster_screen_check" },
  ).catch(() => null);
  const yes = !!r?.deviceScreen;
  if (r) await db.setting.upsert({ where: { key }, create: { key, value: yes ? "yes" : "no" }, update: { value: yes ? "yes" : "no" } }).catch(() => {});
  log("showcase", "info", `screen check: ${yes ? "device screen found" : "no device screen"}`, { templateId, what: r?.what ?? "check failed" });
  return yes;
}

async function showcaseInner(p: { userId: string; templateId: string; note: string; painter: "gpt-image-2.6-sunburst" | "gemini-3.1-flash-lite-image" }) {
  const template = await loadTemplate(p.templateId).catch(() => null);
  if (!template) return { ok: false as const, error: "That design can't be remade (no original image)." };
  const { readFile } = await import("node:fs/promises");
  const path = await import("node:path");
  const screen = await hasDeviceScreen(p.templateId);
  const app = screen ? await readFile(path.join(process.cwd(), "public/upsell/knotfy-home.jpg")) : null;
  const logo = await knotfyMarkPng(512);
  setOwner(p.userId);
  try {
    const out = await runSystemControlledPosterPipeline({
      template,
      request: {
        prompt: `An ad for Knotfy, the WhatsApp selling platform for small businesses. ${p.note.trim() || "Main message: 'Sell more on WhatsApp'. Mention the one Knotfy link: a professional page with the seller's products, every social and a WhatsApp order button."}
${screen
  ? "The design has a real device screen. Show the attached screenshot of the Knotfy home page (knotfy.com) ONLY inside that device's screen, exactly as it looks. NEVER put it on anything else: clocks, watches, boxes, icons, badges, 3D shapes, checkmarks, signs and cards keep their original look exactly."
  : "There is NO device screen in this design. Do not add any screenshot, app, website, profile page or phone UI anywhere. Clocks, watches, boxes, icons, badges, 3D shapes, checkmarks, signs and cards keep their original look exactly."}
Never show a seller's shop or profile page (no bags, no shop names, no sample products). Keep every person, object and its position exactly as in the original design.
${brandRule("knotfy", true)}
Colours: Knotfy green (#00c46a), white and near-black only. No gold, yellow, orange or brown accents, buttons or panels anywhere in the poster.
Show this exact website: knotfy.com. Replace any phone number with the website. Never invent any other website, phone number, social handle, price or statistic.`,
        // One attempt (still quality-checked) keeps the run well inside Vercel's time limit; Generate again for another.
        brandProfile: KNOTFY_BRAND(), imageModel: p.painter, imageSize: "1K", enableVisualQA: true, maxAutoRetries: 0,
        ...(app ? { referenceAssetBase64: app.toString("base64"), referenceAssetMimeType: "image/jpeg", referenceAssetLabel: "Knotfy home page screenshot, knotfy.com: show it ONLY inside the real phone/tablet/laptop/monitor screen" } : {}),
        painterRule: "Only a real phone, tablet, laptop or monitor screen may show an app or website. Every clock, watch, box, icon, badge, 3D shape, card and sign keeps exactly its original look and content.",
        brandLogoBase64: logo.toString("base64"), brandLogoMimeType: "image/png",
      },
    });
    const { costUsd } = await flush(p.userId);
    const imageId = out.record.outputImageUrl.replace(/^\/api\/poster-ai\//, "");
    return { ok: true as const, imageId, costUsd };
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
