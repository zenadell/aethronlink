import "server-only";
import sharp from "sharp";
import { db } from "../db";
import { runStrictSurgicalRevision, runSystemControlledPosterPipeline } from "./engine/poster-engine";
import { flush, forget, imageUrl, prime, setOwner, templateUrl } from "./engine/storage";
import type { LearnedBrandProfile, PosterGenerationRecord, PosterTemplate, TemplateBlueprint } from "./engine/types";

/**
 * Premium AI redesign: the standalone poster-maker engine, run inside Knotfy. It takes an uploaded
 * template's ORIGINAL design and remakes it for the seller (their words, logo, product photo, link),
 * with a planner, the image model, a visual QA check and retries, and pixel-locking for edits.
 * Images and records live in the database (see engine/storage.ts). Paid models (Gemini, GPT Image).
 */

export const PREMIUM_COST = 2; // poster credits for a new premium poster
export const PREMIUM_EDIT_COST = 1; // per change asked for afterwards
export const premiumOn = () => !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);

/**
 * One painter per plan, no jumping between models: Pro uses Gemini Flash-Lite Image (cheap; one more
 * try on the same model only if the quality check finds a broken poster). Business uses GPT Image 2.6
 * Sunburst for new posters and Flare for changes, in one go. Planning and the check use Gemini text.
 */
export type PremiumTier = "pro" | "business";
const PAINTER = {
  pro: { create: "gemini-3.1-flash-lite-image", edit: "gemini-3.1-flash-lite-image", retries: 1 },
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
  try { return await create(p); } catch (e) {
    console.warn("[premium] setup failed", e);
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
        prompt: `${p.prompt}\nShow this exact link as the website/contact: ${brand.contactInfo}. Never invent any other website, domain, phone number or social handle.`, brandProfile: brand, imageModel: PAINTER[p.tier].create, imageSize: "1K", enableVisualQA: true, maxAutoRetries: PAINTER[p.tier].retries,
        ...(photo ? { referenceAssetBase64: b64(photo.data), referenceAssetMimeType: "image/jpeg", referenceAssetLabel: "product photo" } : {}),
        ...(logo ? { brandLogoBase64: logo, brandLogoMimeType: "image/jpeg" } : {}),
      },
    });
    const { costUsd } = await flush(p.userId);
    const rec = out.record;
    const imageId = rec.outputImageUrl.replace(/^\/api\/poster-ai\//, "");
    await db.posterAiGeneration.create({ data: { id: rec.id, userId: p.userId, templateId: p.templateId, imageId, record: JSON.stringify(rec), costUsd } });
    return { ok: true as const, id: rec.id, image: imageUrl(imageId), costUsd, qa: rec.qaReport?.overallScore ?? null };
  } catch (e) {
    console.warn("[premium] create failed", e);
    await flush(p.userId).catch(() => null);
    return { ok: false as const, error: "The AI couldn't finish this design. Nothing was charged; try again in a moment." };
  } finally {
    setOwner(null);
    forget([templateUrl(p.templateId)]);
  }
}

export async function premiumEdit(p: { userId: string; generationId: string; instruction: string; tier: PremiumTier }) {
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
    console.warn("[premium] edit failed", e);
    await flush(p.userId).catch(() => null);
    return { ok: false as const, error: "The AI couldn't make that change cleanly. Nothing was charged; try saying it another way." };
  } finally {
    setOwner(null);
    forget([templateUrl(g.templateId), imageUrl(img.id)]);
  }
}
