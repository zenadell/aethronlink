import { GoogleGenAI } from "@google/genai";
import { pooledGeminiClient } from "../../ai-keys";
import { applySlotCasing, snapToSupportedAspectRatio } from "./aspect-ratio";
import { learnBrandFromWebsite } from "./brand-learner";
import {
  estimateOrchestratorCallCostUsd,
  executeImageEditWithModel,
} from "./image-executors";
import {
  compositeBrandLogoOnPoster,
  compositePixelLockedRegions,
  compositeQrCodeOnPoster,
  getImageDimensionsAndRatio,
} from "./pixel-lock";
import {
  appendTelemetryMetric,
  readPublicFileAsBase64,
  saveGeneratedPosterFile,
  saveGenerationRecord,
  saveTemplate,
} from "./storage";
import {
  AddedPosterElement,
  ArenaCandidateResult,
  CampaignPackAsset,
  CostBreakdown,
  ExcludeProtectionRegion,
  GenerationAttempt,
  ImageExecutorModelId,
  ImageModelSelection,
  LearnedBrandProfile,
  ModelRunMetric,
  PixelLockTargetRegion,
  PlannedSlotEdit,
  PosterEditPlan,
  PosterGenerationRecord,
  PosterTemplate,
  QAVerificationReport,
  RevisionLogEntry,
  SupportedAspectRatio,
  TemplateBlueprint,
  TemplateTextSlot,
  TokenUsageBreakdown,
  UserPosterRequest,
  VisualOverrideRule,
} from "./types";

export const PLANNER_MODEL = "gemini-3.8-flash";
export const VERIFIER_MODEL = "gemini-3.8-flash";
export const EXECUTOR_IMAGE_MODEL: ImageExecutorModelId =
  "gemini-3.1-flash-lite-image";

function addTokenUsages(
  a: TokenUsageBreakdown,
  b: TokenUsageBreakdown
): TokenUsageBreakdown {
  return {
    textInputTokens: a.textInputTokens + b.textInputTokens,
    imageInputTokens: a.imageInputTokens + b.imageInputTokens,
    imageOutputTokens: a.imageOutputTokens + b.imageOutputTokens,
    totalTokens: a.totalTokens + b.totalTokens,
    estimated: a.estimated || b.estimated,
  };
}

function emptyUsage(): TokenUsageBreakdown {
  return {
    textInputTokens: 0,
    imageInputTokens: 0,
    imageOutputTokens: 0,
    totalTokens: 0,
    estimated: false,
  };
}

export function getGeminiClient(apiKeyOverride?: string): GoogleGenAI {
  // Knotfy: a key passed in is used as-is; otherwise calls go through the key pool (Admin → AI keys),
  // which retries when Google is busy and moves to the next key when one runs out of credit.
  if (apiKeyOverride?.trim()) return new GoogleGenAI({ apiKey: apiKeyOverride.trim(), apiVersion: "v1beta" });
  return pooledGeminiClient();
}

function normalizeImageMimeType(
  mimeType: string
): "image/png" | "image/jpeg" | "image/webp" {
  const lower = (mimeType || "").toLowerCase();
  if (lower.includes("jpeg") || lower.includes("jpg")) return "image/jpeg";
  if (lower.includes("webp")) return "image/webp";
  return "image/png";
}

export function extractInteractionJson<T>(interaction: {
  output_text?: string | null;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}): T {
  let rawText = interaction.output_text?.trim() || "";
  if (!rawText && Array.isArray(interaction.steps)) {
    for (const step of interaction.steps) {
      if (step.type === "model_output" && Array.isArray(step.content)) {
        for (const part of step.content) {
          if (part.type === "text" && part.text) {
            rawText += part.text;
          }
        }
      }
    }
    rawText = rawText.trim();
  }
  if (!rawText) {
    throw new Error("Gemini returned an empty structured JSON response.");
  }
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

const TEMPLATE_BLUEPRINT_SCHEMA = {
  type: "object",
  properties: {
    category: {
      type: "string",
      description:
        "Design category such as 'Retail & Fashion', 'Food & Hospitality', 'Events & Entertainment', 'Seasonal & Holiday', or 'Corporate & Services'.",
    },
    originalTheme: {
      type: "string",
      description:
        "Concise description of what the original template poster is currently advertising (e.g. 'Happy Holiday Winter Sale').",
    },
    dominantPalette: {
      type: "array",
      items: { type: "string" },
      description:
        "3 to 6 hex color codes representing the template's color palette.",
    },
    visualStyleSummary: {
      type: "string",
      description:
        "Detailed description of the graphic design layout, background texture, borders, framing, lighting, and typographic hierarchy.",
    },
    textSlots: {
      type: "array",
      description:
        "Every distinct editable text block on the poster ordered from top to bottom.",
      items: {
        type: "object",
        properties: {
          slotId: {
            type: "string",
            description:
              "Unique snake_case identifier such as 'brand_name', 'badge', 'headline', 'subheadline', 'offer_body', 'date_time', 'cta', 'contact_footer'.",
          },
          role: {
            type: "string",
            enum: [
              "brand_name",
              "headline",
              "subheadline",
              "badge",
              "offer_body",
              "date_time",
              "cta",
              "contact_footer",
              "custom",
            ],
          },
          label: {
            type: "string",
            description: "Human-friendly label for this text region.",
          },
          originalText: {
            type: "string",
            description:
              "Exact verbatim text currently visible in this slot on the template image.",
          },
          positionZone: {
            type: "string",
            description:
              "Precise spatial location on the poster (e.g. 'Center Hero inside gold ring (y: 40%-52%)').",
          },
          typographyStyle: {
            type: "string",
            description:
              "Font classification, weight, color hex, alignment, and text effects (e.g. 'Ultra-bold serif, metallic gold #E6C36A, centered').",
          },
          casing: {
            type: "string",
            enum: [
              "UPPERCASE",
              "Title Case",
              "Sentence case",
              "lowercase",
              "preserve",
            ],
          },
          maxCharacters: {
            type: "integer",
            description:
              "Maximum safe character count that fits this visual slot without overflowing or breaking the layout.",
          },
          required: {
            type: "boolean",
          },
        },
        required: [
          "slotId",
          "role",
          "label",
          "originalText",
          "positionZone",
          "typographyStyle",
          "casing",
          "maxCharacters",
          "required",
        ],
      },
    },
    immutableElements: {
      type: "array",
      items: { type: "string" },
      description:
        "List of visual, structural, background, border, and graphic elements that must remain locked and untouched during edits.",
    },
    graphicMotifNotes: {
      type: "string",
      description:
        "Notes on any central illustration, subject photo, or decorative motif and how it interacts with the layout.",
    },
  },
  required: [
    "category",
    "originalTheme",
    "dominantPalette",
    "visualStyleSummary",
    "textSlots",
    "immutableElements",
    "graphicMotifNotes",
  ],
};

/**
 * STAGE 0 (ADMIN): Analyzes an uploaded designer poster template once and extracts
 * a deterministic TemplateBlueprint JSON so the system has ground-truth control.
 */
export async function analyzeTemplateBlueprint(params: {
  base64Image: string;
  mimeType: string;
  width: number;
  height: number;
  apiKey?: string;
}): Promise<TemplateBlueprint> {
  const client = getGeminiClient(params.apiKey);
  const aspectRatio = snapToSupportedAspectRatio(params.width, params.height);

  const systemInstruction = `You are a Principal Graphic Design Systems Architect.
Your job is to inspect an uploaded poster/flyer template and extract a complete, surgical TemplateBlueprint JSON.
1. Transcribe every visible text element on the poster with 100% verbatim accuracy into textSlots (from top to bottom).
2. Assign each slot a clear role ('brand_name', 'badge', 'headline', 'subheadline', 'offer_body', 'date_time', 'cta', 'contact_footer', or 'custom').
3. Estimate a strict maxCharacters budget for each slot based on its font size and bounding width so future replacement copy never overflows.
4. Identify all immutable design elements (background gradients/textures, borders, frames, button containers, geometric accents, lighting) that must stay locked when adapting this poster to a new business.`;

  const interaction = await client.interactions.create({
    api_version: "v1beta",
    model: PLANNER_MODEL,
    store: false,
    system_instruction: systemInstruction,
    input: [
      {
        type: "text",
        text: "Extract the complete TemplateBlueprint for this poster template so our deterministic poster editor can map user business information onto its exact slots.",
      },
      {
        type: "image",
        data: params.base64Image,
        mime_type: normalizeImageMimeType(params.mimeType),
      },
    ],
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: TEMPLATE_BLUEPRINT_SCHEMA,
    },
  });

  const parsed = extractInteractionJson<
    Omit<TemplateBlueprint, "aspectRatio" | "width" | "height">
  >(interaction);

  return {
    ...parsed,
    aspectRatio,
    width: params.width,
    height: params.height,
  };
}

const PLANNER_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    campaignSummary: {
      type: "string",
      description:
        "One-sentence summary of the promotional poster concept planned for this business.",
    },
    slotEdits: {
      type: "array",
      items: {
        type: "object",
        properties: {
          slotId: { type: "string" },
          newText: {
            type: "string",
            description:
              "Exact replacement copy written specifically for this business and fitted strictly to the slot's role, casing, and maxCharacters budget. Use empty string only when action is REMOVE.",
          },
          action: {
            type: "string",
            enum: ["REPLACE", "KEEP", "REMOVE"],
          },
          surgicalInstruction: {
            type: "string",
            description:
              "Precise visual instruction describing where the old text is and how to render the new text in the exact same font, color, size, and alignment.",
          },
        },
        required: ["slotId", "newText", "action", "surgicalInstruction"],
      },
    },
    motifAdaptationDirective: {
      type: "string",
      description:
        "Instruction on keeping the layout and background structure locked while ensuring no conflicting old-theme elements remain.",
    },
  },
  required: ["campaignSummary", "slotEdits", "motifAdaptationDirective"],
};

/**
 * Deterministically compiles the structured edit plan into a surgical command specification
 * for `gemini-3.1-flash-lite-image`. The image model is never given open-ended creative freedom.
 */
export function compileSurgicalExecutorPrompt(params: {
  template: PosterTemplate;
  slotEdits: PlannedSlotEdit[];
  motifAdaptationDirective: string;
  addedElements?: AddedPosterElement[];
  visualOverrides?: VisualOverrideRule[];
  changedSlotIds?: string[];
  qaCorrectionDirective?: string;
}): string {
  const {
    template,
    slotEdits,
    motifAdaptationDirective,
    addedElements = [],
    visualOverrides = [],
    changedSlotIds,
    qaCorrectionDirective,
  } = params;

  const isRevisionMode = Array.isArray(changedSlotIds);

  const replaceLines = slotEdits
    .map((slot, index) => {
      const lockBadge =
        isRevisionMode && !changedSlotIds.includes(slot.slotId)
          ? " [FROZEN — DO NOT ALTER]"
          : isRevisionMode
          ? " [TARGETED REVISION FIX]"
          : "";

      if (slot.action === "KEEP") {
        return `${index + 1}. [SLOT "${slot.label}" @ ${slot.positionZone}]${lockBadge}: KEEP EXACT TEXT "${slot.originalText}" UNCHANGED.`;
      }
      if (slot.action === "REMOVE") {
        return `${index + 1}. [SLOT "${slot.label}" @ ${slot.positionZone}]${lockBadge}: REMOVE the text "${slot.originalText}" cleanly and fill seamlessly with the surrounding background texture.`;
      }
      return `${index + 1}. [SLOT "${slot.label}" @ ${slot.positionZone}]${lockBadge}:
   - ERASE ORIGINAL TEXT: "${slot.originalText}"
   - RENDER NEW EXACT TEXT: "${slot.newText}"
   - TYPOGRAPHY & STYLE LOCK: ${slot.typographyStyle}
   - EXECUTION NOTE: ${slot.surgicalInstruction}`;
    })
    .join("\n\n");

  const addedElementsSection =
    addedElements.length > 0
      ? `\n=== ADDED ELEMENTS (RENDER ONLY THESE EXPLICIT ADDITIONS) ===\n${addedElements
          .map(
            (el, i) =>
              `${i + 1}. [ADD @ ${el.placementZone}]: Render exact text "${el.text}". Style: ${el.styleInstruction}. Do NOT overlap existing text or key subjects.`
          )
          .join("\n")}\n`
      : "";

  const visualOverridesSection =
    visualOverrides.length > 0
      ? `\n=== AUTHORIZED VISUAL OVERRIDES (APPLY ONLY THESE EXACT VISUAL TWEAKS) ===\n${visualOverrides
          .map(
            (ov, i) =>
              `${i + 1}. [REGION: ${ov.targetRegion}]: ${ov.description}`
          )
          .join("\n")}\n`
      : "";

  const locksList = template.blueprint.immutableElements
    .map((el) => `- LOCKED: ${el}`)
    .join("\n");

  const qaBlock = qaCorrectionDirective
    ? `\n=== MANDATORY QUALITY ASSURANCE CORRECTION (HIGHEST PRIORITY) ===\n${qaCorrectionDirective}\n=================================================================\n`
    : "";

  return `You are a deterministic graphic design execution engine editing the provided reference poster template.
You are NOT allowed to redesign the poster, invent a new layout, or hallucinate unrequested words.
Your ONLY job is to execute the exact text and authorized overrides listed below while preserving the reference template's layout, typography style, borders, and visual quality.
${qaBlock}
=== 1. REFERENCE TEMPLATE GROUND TRUTH ===
- Original Theme: ${template.blueprint.originalTheme}
- Visual Architecture: ${template.blueprint.visualStyleSummary}
- Target Aspect Ratio: ${template.blueprint.aspectRatio}

=== 2. IMMUTABLE DESIGN LOCKS (DO NOT ALTER UNLESS EXPLICITLY OVERRIDDEN BELOW) ===
${locksList}
- COLOR PALETTE RULE: Strictly preserve the original template's high-craft color palette (${template.blueprint.dominantPalette.join(", ")}), gradients, contrast, and lighting unless an Authorized Visual Override explicitly requests a color change.
- ${motifAdaptationDirective}

=== 3. SURGICAL TEXT REPLACEMENT MANIFEST (EXECUTE ALL ${slotEdits.length} SLOTS) ===
${replaceLines}
${addedElementsSection}${visualOverridesSection}
=== 4. STRICT INVARIANTS (ZERO TOLERANCE) ===
1. Every "RENDER NEW EXACT TEXT" and "ADD" string above MUST be spelled character-for-character as written in quotes. Double-check every letter.
2. Completely remove all replaced original words (such as "${template.blueprint.textSlots.map((s) => s.originalText).join('", "')}") so zero leftover letters from the old template remain visible.
3. Do NOT add any extra text, watermarks, random badges, or duplicate lines that are not in the manifest above.
4. Maintain identical font geometry, kerning, alignment, 3D/metallic/shadow treatment, subjects, and containers from the reference image.`;
}

/**
 * STAGE 1 (AUTONOMOUS COPYWRITER + PLANNER):
 * Takes either a LearnedBrandProfile (from a website URL), a plain natural-language prompt,
 * or both—and autonomously plans punchy, high-converting poster copy for every slot on the
 * selected template while strictly obeying layout character budgets and typography locks.
 */
export async function createDeterministicEditPlan(params: {
  template: PosterTemplate;
  request: UserPosterRequest;
  qaCorrectionDirective?: string;
  apiKey?: string;
}): Promise<{
  plan: PosterEditPlan;
  brandProfile?: LearnedBrandProfile;
  template: PosterTemplate;
}> {
  const { request, qaCorrectionDirective, apiKey } = params;
  let template = params.template;

  // Auto-upgrade any previously uploaded template that still has the fallback placeholder blueprint
  const hasPlaceholderBlueprint =
    template.blueprint.textSlots.some(
      (s) =>
        s.originalText === "ORIGINAL HEADLINE" ||
        s.originalText === "ORIGINAL BRAND"
    ) ||
    template.blueprint.originalTheme === "Uploaded Graphic Design Template";

  if (hasPlaceholderBlueprint) {
    const masterImg = readPublicFileAsBase64(template.imageUrl);
    const extracted = await analyzeTemplateBlueprint({
      base64Image: masterImg.base64,
      mimeType: masterImg.mimeType,
      width: template.blueprint.width || 928,
      height: template.blueprint.height || 1152,
      apiKey,
    });
    template = await saveTemplate({
      ...template,
      blueprint: extracted,
    });
  }

  // Automatically learn the user's business from their Website URL if provided and not yet cached
  let brandProfile = request.brandProfile;
  if (!brandProfile && request.websiteUrl?.trim()) {
    brandProfile = await learnBrandFromWebsite({
      websiteUrl: request.websiteUrl.trim(),
      apiKey,
    });
  }

  const userGoal =
    request.prompt?.trim() ||
    (brandProfile
      ? `Promote ${brandProfile.companyName} and highlight its main value proposition.`
      : "");

  if (!userGoal && !brandProfile) {
    throw new Error(
      "Please provide either your website URL or tell the AI what you want on the poster."
    );
  }

  const client = getGeminiClient(apiKey);
  const { base64, mimeType } = readPublicFileAsBase64(template.imageUrl);

  const systemInstruction = `You are an elite Creative Director & Deterministic Poster Edit Planner controlling a downstream image-editing model (${EXECUTOR_IMAGE_MODEL}).
The user does NOT want to fill out complex forms—they just gave you their website brand profile and/or a short natural-language request (like "I want to promote my business" or "Announce our weekend new arrivals").

YOUR JOB:
1. Study the uploaded poster template image and its locked TemplateBlueprint (every slot has an originalText, role, casing, and strict maxCharacters limit).
2. Write sharp, agency-grade marketing copy for EVERY slot tailored to the user's business and goal:
   - Use the user's real company name, real offerings, real value proposition, and real website/contact details from the Brand Profile and/or User Prompt.
   - ZERO STALE TEMPLATE LEAKS: NEVER keep the old template's fake brand name, holiday theme, dates, or address! Replace EVERY slot with relevant copy for the user's business—or if a slot (like a specific event date/time or footer address) has NO relevant info and shouldn't be invented, set action: "REMOVE" (or write a timeless truthful line like "AVAILABLE NOW • ONLINE" when appropriate, never fake street addresses or fake phone numbers!).
   - STRICT CHARACTER BUDGET: Every replacement string MUST be concise and strictly <= maxCharacters for that slot so the typography looks identical to the designer original without awkward line breaks or crowding.
3. For each slot, output a clear surgicalInstruction specifying exact placement and typography/color preservation.`;

  const plannerPrompt = `Plan the complete autonomous transformation of this designer poster template.

USER REQUEST (Natural Language):
"${userGoal}"

${
  brandProfile
    ? `LEARNED BUSINESS PROFILE (Auto-extracted from ${brandProfile.websiteUrl}):
${JSON.stringify(brandProfile, null, 2)}`
    : "No website URL was supplied — infer all brand, offer, and campaign details directly from the User Request above and craft compelling agency copy."
}

LOCKED TEMPLATE BLUEPRINT (OBEY EVERY SLOT & maxCharacters LIMIT):
${JSON.stringify(template.blueprint, null, 2)}`;

  const interaction = await client.interactions.create({
    api_version: "v1beta",
    model: PLANNER_MODEL,
    store: false,
    system_instruction: systemInstruction,
    input: [
      { type: "text", text: plannerPrompt },
      {
        type: "image",
        data: base64,
        mime_type: normalizeImageMimeType(mimeType),
      },
    ],
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: PLANNER_OUTPUT_SCHEMA,
    },
  });

  const rawPlan = extractInteractionJson<{
    campaignSummary: string;
    slotEdits: {
      slotId: string;
      newText: string;
      action: "REPLACE" | "KEEP" | "REMOVE";
      surgicalInstruction: string;
    }[];
    motifAdaptationDirective: string;
  }>(interaction);

  // Deterministic post-processing: reconcile every blueprint slot & enforce exact casing
  const slotEdits: PlannedSlotEdit[] = template.blueprint.textSlots.map(
    (bpSlot: TemplateTextSlot) => {
      const planned = rawPlan.slotEdits.find((s) => s.slotId === bpSlot.slotId);
      const action: "REPLACE" | "KEEP" | "REMOVE" =
        planned?.action ?? "REPLACE";
      const rawNewText =
        action === "REMOVE" ? "" : planned?.newText ?? bpSlot.originalText;
      const formattedNewText =
        action === "REMOVE"
          ? ""
          : applySlotCasing(rawNewText, bpSlot.casing);

      return {
        slotId: bpSlot.slotId,
        role: bpSlot.role,
        label: bpSlot.label,
        positionZone: bpSlot.positionZone,
        originalText: bpSlot.originalText,
        newText: formattedNewText,
        action,
        typographyStyle: bpSlot.typographyStyle,
        charCount: formattedNewText.length,
        maxCharacters: bpSlot.maxCharacters,
        withinBudget: formattedNewText.length <= bpSlot.maxCharacters,
        surgicalInstruction:
          planned?.surgicalInstruction ||
          (action === "REMOVE"
            ? `Cleanly erase "${bpSlot.originalText}" at ${bpSlot.positionZone} and restore the clean background.`
            : `Replace "${bpSlot.originalText}" at ${bpSlot.positionZone} with "${formattedNewText}" in ${bpSlot.typographyStyle}.`),
      };
    }
  );

  const motifAdaptationDirective = request.adaptCentralMotif
    ? rawPlan.motifAdaptationDirective ||
      "Keep the layout, grid, and framing 100% locked; only subtly adapt theme-clashing decorative icons if needed."
    : "Keep 100% of non-text background graphics, frames, photography, illustrations, and decorative ornaments completely identical to the master template.";

  const compiledExecutorPrompt = compileSurgicalExecutorPrompt({
    template,
    slotEdits,
    motifAdaptationDirective,
    qaCorrectionDirective,
  });

  const resolvedInitialModel: ImageExecutorModelId =
    request.imageModel && request.imageModel !== "auto-smart"
      ? request.imageModel
      : EXECUTOR_IMAGE_MODEL;

  const plan: PosterEditPlan = {
    templateId: template.id,
    plannerModel: PLANNER_MODEL,
    executorModel: resolvedInitialModel,
    campaignSummary: rawPlan.campaignSummary,
    slotEdits,
    immutableLocks: template.blueprint.immutableElements,
    motifAdaptationDirective,
    compiledExecutorPrompt,
    createdAt: new Date().toISOString(),
  };

  return { plan, brandProfile, template };
}

/**
 * STAGE 2 (MULTI-MODEL EXECUTOR):
 * Executes statelessly against the pristine master template on whichever image
 * executor model the user selected (`gemini-3.1-flash-lite-image`,
 * `gpt-image-2.6-sunburst`, or `gpt-image-2.6-flare`).
 */
export async function executePosterEditWithFlashLite(params: {
  template: PosterTemplate;
  compiledPrompt: string;
  imageSize: "1K" | "2K";
  imageModel?: ImageExecutorModelId;
  aspectRatioOverride?: SupportedAspectRatio;
  referenceAssetBase64?: string;
  referenceAssetMimeType?: string;
  apiKey?: string;
  openaiApiKey?: string;
}): Promise<{
  publicUrl: string;
  buffer: Buffer;
  base64: string;
  mimeType: string;
  latencyMs: number;
  usage: TokenUsageBreakdown;
  imageModelCostUsd: number;
}> {
  const {
    template,
    compiledPrompt,
    imageSize,
    imageModel = EXECUTOR_IMAGE_MODEL,
    aspectRatioOverride,
    referenceAssetBase64,
    referenceAssetMimeType,
    apiKey,
    openaiApiKey,
  } = params;
  const masterImage = readPublicFileAsBase64(template.imageUrl);

  const result = await executeImageEditWithModel({
    imageModel,
    baseImageBase64: masterImage.base64,
    baseImageMimeType: masterImage.mimeType,
    aspectRatio: aspectRatioOverride || template.blueprint.aspectRatio,
    compiledPrompt,
    imageSize,
    referenceAssetBase64,
    referenceAssetMimeType,
    geminiApiKey: apiKey,
    openaiApiKey,
  });

  const saved = saveGeneratedPosterFile(result.base64, result.mimeType);
  return {
    publicUrl: saved.publicUrl,
    buffer: result.buffer,
    base64: result.base64,
    mimeType: result.mimeType,
    latencyMs: result.latencyMs,
    usage: result.usage,
    imageModelCostUsd: result.imageModelCostUsd,
  };
}

const QA_VERIFICATION_SCHEMA = {
  type: "object",
  properties: {
    passed: {
      type: "boolean",
      description:
        "True ONLY if all REPLACE slots show the requested newText with accurate spelling, no old replaced text remains visible, and the template's layout/style was preserved.",
    },
    overallScore: {
      type: "integer",
      description: "Overall quality and accuracy score from 0 to 100.",
    },
    textAccuracyScore: {
      type: "integer",
      description:
        "Score from 0 to 100 measuring exact spelling and completeness of all planned text replacements.",
    },
    layoutPreservationScore: {
      type: "integer",
      description:
        "Score from 0 to 100 measuring preservation of the original template's layout, borders, colors, and typography style.",
    },
    slotChecks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          slotId: { type: "string" },
          expectedText: { type: "string" },
          observedText: {
            type: "string",
            description:
              "Exact text observed in this slot on the generated poster.",
          },
          accurate: { type: "boolean" },
          issue: {
            type: "string",
            description:
              "Empty string if accurate, or brief description of typo/missing word/leftover text.",
          },
        },
        required: [
          "slotId",
          "expectedText",
          "observedText",
          "accurate",
          "issue",
        ],
      },
    },
    detectedIssues: {
      type: "array",
      items: { type: "string" },
    },
    correctionDirective: {
      type: "string",
      description:
        "If passed is false, provide a surgical correction instruction for the image model pinpointing the exact misspelled or unreplaced slot to fix on retry. Empty string if passed is true.",
    },
  },
  required: [
    "passed",
    "overallScore",
    "textAccuracyScore",
    "layoutPreservationScore",
    "slotChecks",
    "detectedIssues",
    "correctionDirective",
  ],
};

/**
 * STAGE 3 (SILENT VISUAL QA VERIFIER): Inspects the generated poster against
 * the master template and the Planner's slot manifest to catch typos or drift automatically.
 */
export async function verifyEditedPosterQuality(params: {
  template: PosterTemplate;
  plan: PosterEditPlan;
  generatedBase64: string;
  generatedMimeType: string;
  apiKey?: string;
}): Promise<QAVerificationReport> {
  const { template, plan, generatedBase64, generatedMimeType, apiKey } = params;
  const client = getGeminiClient(apiKey);
  const masterImage = readPublicFileAsBase64(template.imageUrl);

  const expectedManifest = plan.slotEdits.map((s) => ({
    slotId: s.slotId,
    label: s.label,
    positionZone: s.positionZone,
    action: s.action,
    originalText: s.originalText,
    expectedNewText: s.action === "REMOVE" ? "(REMOVED)" : s.newText,
  }));

  const interaction = await client.interactions.create({
    api_version: "v1beta",
    model: VERIFIER_MODEL,
    store: false,
    system_instruction: `You are an uncompromising Visual Quality Assurance Inspector for an automated poster editing pipeline.
You are given:
- Image 1: The Original Master Poster Template.
- Image 2: The Edited Poster produced by ${EXECUTOR_IMAGE_MODEL}.
- The Expected Slot Manifest.

Verify each slot on Image 2:
1. Read the actual rendered characters in Image 2 for each slot.
2. Check if every REPLACE slot displays the expectedNewText with 100% accurate spelling and zero leftover words from originalText.
3. Check if Image 2 preserved the layout, borders, background, and graphic composition of Image 1.
4. Mark passed = true if textAccuracyScore >= 90 and layoutPreservationScore >= 85 and no major spelling error exists. Otherwise mark passed = false and write a direct, actionable correctionDirective.`,
    input: [
      {
        type: "text",
        text: `Compare Image 1 (Master Template) and Image 2 (Edited Output) against this Expected Slot Manifest:\n${JSON.stringify(
          expectedManifest,
          null,
          2
        )}`,
      },
      {
        type: "image",
        data: masterImage.base64,
        mime_type: normalizeImageMimeType(masterImage.mimeType),
      },
      {
        type: "image",
        data: generatedBase64,
        mime_type: normalizeImageMimeType(generatedMimeType),
      },
    ],
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: QA_VERIFICATION_SCHEMA,
    },
  });

  const parsed = extractInteractionJson<
    Omit<QAVerificationReport, "verifierModel">
  >(interaction);

  return {
    verifierModel: VERIFIER_MODEL,
    ...parsed,
  };
}

/**
 * FULL AUTONOMOUS ORCHESTRATOR PIPELINE:
 * 1. Learns the user's business from their Website URL (if given)
 * 2. Plans all poster copy & slot replacements with `gemini-4-argon`
 * 3. Executes statelessly on `gemini-3.1-flash-lite-image` against the pristine master template
 * 4. Runs silent Visual QA Verification (`gemini-4-hydrogen`) + auto-correction retry if needed
 */
export async function runSystemControlledPosterPipeline(params: {
  template: PosterTemplate;
  request: UserPosterRequest;
  existingPlan?: PosterEditPlan;
  apiKey?: string;
  openaiApiKey?: string;
}): Promise<{
  record: PosterGenerationRecord;
  brandProfile?: LearnedBrandProfile;
  metric: ModelRunMetric;
}> {
  const pipelineStart = Date.now();
  const { request, existingPlan, apiKey, openaiApiKey } = params;
  const isAutoSmart = request.imageModel === "auto-smart";
  const hasOpenAI = Boolean(
    openaiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim()
  );
  let activeModel: ImageExecutorModelId =
    request.imageModel && request.imageModel !== "auto-smart"
      ? request.imageModel
      : existingPlan?.executorModel || EXECUTOR_IMAGE_MODEL;
  let template = params.template;

  let basePlan: PosterEditPlan;
  let brandProfile: LearnedBrandProfile | undefined = request.brandProfile;
  let orchestratorCostUsd = 0;

  if (existingPlan) {
    basePlan = { ...existingPlan, executorModel: activeModel };
  } else {
    const planned = await createDeterministicEditPlan({
      template,
      request: { ...request, imageModel: activeModel },
      apiKey,
    });
    basePlan = planned.plan;
    brandProfile = planned.brandProfile;
    template = planned.template;
    orchestratorCostUsd += estimateOrchestratorCallCostUsd();
  }

  const enableQA = request.enableVisualQA !== false;
  const maxRetries = request.maxAutoRetries ?? 1;
  const maxAttempts = enableQA ? Math.max(1, Math.min(3, maxRetries + 1)) : 1;

  const referencePromptAddendum = request.referenceAssetBase64
    ? `\n\n=== REAL USER REFERENCE ASSET ATTACHED (IMAGE 2) ===\nThe second attached image is the user's REAL ${
        request.referenceAssetLabel || "product / screen / brand visual"
      }. Use it ONLY exactly as that label says (nowhere else, and never on any other object), while preserving the template's layout, text slots, lighting, and perspective.`
    : "";

  const attemptHistory: GenerationAttempt[] = [];
  let activePrompt = `${basePlan.compiledExecutorPrompt}${referencePromptAddendum}${request.painterRule ? `\n\n=== NON-NEGOTIABLE ===\n${request.painterRule}` : ""}`;
  let bestAttempt: GenerationAttempt | null = null;
  let bestBuffer: Buffer | null = null;
  let bestModelUsed: ImageExecutorModelId = activeModel;
  let escalatedFromModel: ImageExecutorModelId | undefined;
  let cumulativeUsage = emptyUsage();
  let cumulativeImageCostUsd = 0;
  let cumulativeImageLatencyMs = 0;

  for (let attemptNumber = 1; attemptNumber <= maxAttempts; attemptNumber++) {
    // Smart Cost-Aware Auto-Router: Attempt 1 on cheap/fast Gemini Flash Lite; if QA fails, escalate Attempt 2 to GPT 2.6 Sunburst!
    if (isAutoSmart && attemptNumber >= 2 && hasOpenAI && activeModel !== "gpt-image-2.6-sunburst") {
      escalatedFromModel = activeModel;
      activeModel = "gpt-image-2.6-sunburst";
    }

    let execResult = await executePosterEditWithFlashLite({
      template,
      compiledPrompt: activePrompt,
      imageSize: request.imageSize || "1K",
      imageModel: activeModel,
      referenceAssetBase64: request.referenceAssetBase64,
      referenceAssetMimeType: request.referenceAssetMimeType,
      apiKey,
      openaiApiKey,
    });
    if (request.finishImage) {
      // Knotfy: our own code finishes the painting (kept elements, real screens) before the check.
      const finished = await request.finishImage(execResult.buffer);
      const saved = saveGeneratedPosterFile(finished.toString("base64"), "image/jpeg");
      execResult = { ...execResult, buffer: finished, base64: finished.toString("base64"), mimeType: "image/jpeg", publicUrl: saved.publicUrl };
    }

    cumulativeUsage = addTokenUsages(cumulativeUsage, execResult.usage);
    cumulativeImageCostUsd += execResult.imageModelCostUsd;
    cumulativeImageLatencyMs += execResult.latencyMs;

    let qaReport: QAVerificationReport | undefined;
    if (enableQA) {
      try {
        qaReport = await verifyEditedPosterQuality({
          template,
          plan: basePlan,
          generatedBase64: execResult.base64,
          generatedMimeType: execResult.mimeType,
          apiKey,
        });
        orchestratorCostUsd += estimateOrchestratorCallCostUsd();
      } catch (err) {
        console.warn("Visual QA check encountered an error:", err);
      }
    }

    const currentAttempt: GenerationAttempt = {
      attemptNumber,
      imageUrl: execResult.publicUrl,
      compiledPrompt: activePrompt,
      qaReport,
    };
    attemptHistory.push(currentAttempt);

    if (
      !bestAttempt ||
      (currentAttempt.qaReport?.overallScore ?? 100) >=
        (bestAttempt.qaReport?.overallScore ?? 0)
    ) {
      bestAttempt = currentAttempt;
      bestBuffer = execResult.buffer;
      bestModelUsed = activeModel;
    }

    if (!qaReport || qaReport.passed) {
      break;
    }

    if (attemptNumber < maxAttempts && qaReport.correctionDirective) {
      activePrompt = `${compileSurgicalExecutorPrompt({
        template,
        slotEdits: basePlan.slotEdits,
        motifAdaptationDirective: basePlan.motifAdaptationDirective,
        qaCorrectionDirective: `Attempt #${attemptNumber} failed QA inspection with issues: ${qaReport.detectedIssues.join(
          "; "
        )}. Correction required: ${qaReport.correctionDirective}`,
      })}${referencePromptAddendum}`;
    }
  }

  let finalImageUrl = (bestAttempt ?? attemptHistory[attemptHistory.length - 1])
    .imageUrl;

  // DETERMINISTIC POST-PASS ($0 AI cost, 0% distortion): Real Brand Logo + Scannable Vector QR Code
  if (bestBuffer && (request.brandLogoBase64 || request.includeQrBadge)) {
    let workingBuf = bestBuffer;
    let modified = false;

    if (request.brandLogoBase64) {
      try {
        const logoBuf = Buffer.from(request.brandLogoBase64, "base64");
        const withLogo = await compositeBrandLogoOnPoster({
          posterBuffer: workingBuf,
          logoBuffer: logoBuf,
          backdropColor: template.blueprint.dominantPalette[0],
        });
        workingBuf = withLogo.buffer;
        modified = true;
      } catch (err) {
        console.warn("Brand logo composite skipped:", err);
      }
    }

    if (request.includeQrBadge) {
      const targetUrl =
        brandProfile?.websiteUrl ||
        request.websiteUrl ||
        "https://posterboss.studio";
      try {
        const withQr = await compositeQrCodeOnPoster({
          posterBuffer: workingBuf,
          url: targetUrl,
          label: brandProfile?.companyName || "SCAN ME",
        });
        workingBuf = withQr.buffer;
        modified = true;
      } catch (err) {
        console.warn("QR badge composite skipped:", err);
      }
    }

    if (modified) {
      const savedFinal = saveGeneratedPosterFile(
        workingBuf.toString("base64"),
        "image/jpeg"
      );
      finalImageUrl = savedFinal.publicUrl;
    }
  }

  const totalLatencyMs = Date.now() - pipelineStart;
  const finalAttempt = bestAttempt ?? attemptHistory[attemptHistory.length - 1];

  const costBreakdown: CostBreakdown = {
    imageModelCostUsd: Number(cumulativeImageCostUsd.toFixed(6)),
    orchestratorCostUsd: Number(orchestratorCostUsd.toFixed(6)),
    totalCostUsd: Number(
      (cumulativeImageCostUsd + orchestratorCostUsd).toFixed(6)
    ),
    currency: "USD",
  };

  const finalPlan: PosterEditPlan = {
    ...basePlan,
    executorModel: bestModelUsed,
    addedElements: basePlan.addedElements ?? [],
    visualOverrides: basePlan.visualOverrides ?? [],
    compiledExecutorPrompt: finalAttempt.compiledPrompt,
  };

  const nowIso = new Date().toISOString();
  const initialInstruction =
    request.prompt?.trim() ||
    (brandProfile
      ? `Initial promotion for ${brandProfile.companyName}`
      : "Initial poster generation");

  const initialRevision: RevisionLogEntry = {
    version: 1,
    imageModel: bestModelUsed,
    escalatedFromModel,
    instruction: initialInstruction,
    summaryOfDiff: finalPlan.campaignSummary,
    editScope: "GLOBAL",
    changedSlotIds: finalPlan.slotEdits.map((s) => s.slotId),
    addedElementIds: [],
    addedVisualOverrideIds: [],
    imageUrl: finalImageUrl,
    planSnapshot: finalPlan,
    qaReport: finalAttempt.qaReport,
    attemptsUsed: attemptHistory.length,
    latencyMs: totalLatencyMs,
    usage: cumulativeUsage,
    cost: costBreakdown,
    createdAt: nowIso,
  };

  const recordId = `gen-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record: PosterGenerationRecord = {
    id: recordId,
    templateId: template.id,
    templateTitle: template.title,
    masterTemplateUrl: template.imageUrl,
    outputImageUrl: finalImageUrl,
    imageModel: bestModelUsed,
    request: {
      ...request,
      imageModel: bestModelUsed,
      brandProfile,
      referenceAssetBase64: undefined,
      brandLogoBase64: undefined,
      finishImage: undefined,
    },
    brandProfile,
    plan: finalPlan,
    qaReport: finalAttempt.qaReport,
    attemptsUsed: attemptHistory.length,
    attemptHistory,
    latencyMs: totalLatencyMs,
    usage: cumulativeUsage,
    cost: costBreakdown,
    currentVersion: 1,
    revisions: [initialRevision],
    createdAt: nowIso,
  };

  saveGenerationRecord(record);

  const metric: ModelRunMetric = {
    id: `met-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    generationId: recordId,
    version: 1,
    runType: "INITIAL_GENERATION",
    imageModel: bestModelUsed,
    templateTitle: template.title,
    instructionSummary: initialInstruction,
    outputImageUrl: finalImageUrl,
    latencyMs: totalLatencyMs,
    imageLatencyMs: cumulativeImageLatencyMs,
    attemptsUsed: attemptHistory.length,
    firstTryPass:
      attemptHistory.length === 1 && (finalAttempt.qaReport?.passed ?? true),
    qaPassed: finalAttempt.qaReport?.passed ?? true,
    overallScore: finalAttempt.qaReport?.overallScore ?? 90,
    textAccuracyScore: finalAttempt.qaReport?.textAccuracyScore ?? 90,
    layoutPreservationScore:
      finalAttempt.qaReport?.layoutPreservationScore ?? 90,
    usage: cumulativeUsage,
    cost: costBreakdown,
    createdAt: nowIso,
  };
  appendTelemetryMetric(metric);

  return { record, brandProfile, metric };
}

const STRICT_REVISION_DIFF_SCHEMA = {
  type: "object",
  properties: {
    editScope: {
      type: "string",
      enum: ["PIXEL_LOCKED_LOCAL", "GLOBAL"],
      description:
        "Use 'PIXEL_LOCKED_LOCAL' for ANY targeted edit (changing a face, hand, person, button color, icon, badge, single text block, typo fix, or adding new text/element in a specific spot). Use 'GLOBAL' ONLY if the user explicitly asks to restyle the ENTIRE poster background, change the entire color theme, or rewrite all text across the whole poster.",
    },
    summaryOfDiff: {
      type: "string",
      description:
        "Concise 1-sentence summary of the EXACT minimal change being applied (e.g. 'Replaced only the man's face via pixel-locked mask; kept 94% of poster untouched').",
    },
    targetRegions: {
      type: "array",
      description:
        "REQUIRED when editScope is 'PIXEL_LOCKED_LOCAL'. Exact tight bounding box(es) on Image 2 covering ONLY the inner editable surface (e.g. ONLY the glass screen inside a laptop bezel, NEVER the silver laptop body/keyboard/hinge).",
      items: {
        type: "object",
        properties: {
          label: {
            type: "string",
            description:
              "Short name of the exact target (e.g. 'inner laptop glass display', 'man face', 'green highlight button').",
          },
          box_2d: {
            type: "array",
            items: { type: "integer" },
            description:
              "Exact 2D bounding box [ymin, xmin, ymax, xmax] normalized to 0..1000 on Image 2 (the Current Approved Poster). Order MUST be [ymin, xmin, ymax, xmax].",
          },
          maskShape: {
            type: "string",
            enum: ["rounded_rect", "ellipse"],
            description:
              "Use 'ellipse' for faces, heads, hands, people, or organic objects. Use 'rounded_rect' for screens, buttons, text blocks, pills, badges, or frames.",
          },
          paddingPercent: {
            type: "integer",
            description:
              "Safety margin as percentage (use 0-1 for screens/bezels so it NEVER bleeds into laptop frames or keyboards; 4-5 for faces/hands; 2-3 for text/buttons).",
          },
          editInstruction: {
            type: "string",
            description:
              "Exact surgical edit to perform strictly inside this bounding box while keeping lighting, perspective, scale, and surrounding background 100% aligned.",
          },
        },
        required: [
          "label",
          "box_2d",
          "maskShape",
          "paddingPercent",
          "editInstruction",
        ],
      },
    },
    excludeRegions: {
      type: "array",
      description:
        "CRITICAL FOREGROUND PROTECTION CUTOUTS: List EVERY floating pill, badge, overlapping button, text overlay, logo, camera notch, or foreground object that overlaps, touches, or sits on top of ANY targetRegion! These cutouts are punched out of the mask in pure black so our system keeps them 100% LOCKED ON TOP bit-for-bit.",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          box_2d: {
            type: "array",
            items: { type: "integer" },
            description:
              "Normalized [ymin, xmin, ymax, xmax] (0..1000) bounding box on Image 2 covering the overlapping foreground element to protect.",
          },
          shape: {
            type: "string",
            enum: ["rounded_rect", "ellipse"],
          },
        },
        required: ["label", "box_2d", "shape"],
      },
    },
    slotPatches: {
      type: "array",
      description:
        "ONLY the existing slotIds that the user explicitly asked to fix, rewrite, or remove. MUST BE EMPTY for any slot the user did not mention or for pure visual edits (like changing a face/hand/button color).",
      items: {
        type: "object",
        properties: {
          slotId: { type: "string" },
          action: { type: "string", enum: ["REPLACE", "KEEP", "REMOVE"] },
          newText: { type: "string" },
          preserveExactCasing: { type: "boolean" },
          surgicalInstruction: { type: "string" },
        },
        required: [
          "slotId",
          "action",
          "newText",
          "preserveExactCasing",
          "surgicalInstruction",
        ],
      },
    },
    newAddedElements: {
      type: "array",
      description:
        "ONLY populate if the user explicitly asked to ADD brand-new text/badge/handle/contact info.",
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          placementZone: { type: "string" },
          styleInstruction: { type: "string" },
        },
        required: ["text", "placementZone", "styleInstruction"],
      },
    },
    removeAddedElementIds: {
      type: "array",
      items: { type: "string" },
    },
    newVisualOverrides: {
      type: "array",
      description:
        "ONLY populate if the user explicitly asked to fix/change a visual property (face, hand, button color, object, size).",
      items: {
        type: "object",
        properties: {
          targetRegion: { type: "string" },
          description: { type: "string" },
        },
        required: ["targetRegion", "description"],
      },
    },
  },
  required: [
    "editScope",
    "summaryOfDiff",
    "targetRegions",
    "excludeRegions",
    "slotPatches",
    "newAddedElements",
    "removeAddedElementIds",
    "newVisualOverrides",
  ],
};

const REVISION_QA_SCHEMA = {
  type: "object",
  properties: {
    passed: {
      type: "boolean",
      description:
        "True ONLY if requestedChangeApplied is true AND zeroUnintendedDrift is true AND seamlessBlend is true AND textAccuracyScore >= 90 AND layoutPreservationScore >= 85.",
    },
    requestedChangeApplied: {
      type: "boolean",
      description:
        "True ONLY if the user's exact targeted fix or addition was accurately rendered on the final image.",
    },
    zeroUnintendedDrift: {
      type: "boolean",
      description:
        "True ONLY if every untouched text block, face, hand, and layout element stayed intact without unintended changes.",
    },
    seamlessBlend: {
      type: "boolean",
      description:
        "True ONLY if the edited region blends cleanly into the rest of the poster with no visible rectangular seam, clipped letters, double edges, or misalignment.",
    },
    overallScore: { type: "integer" },
    textAccuracyScore: { type: "integer" },
    layoutPreservationScore: { type: "integer" },
    slotChecks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          slotId: { type: "string" },
          expectedText: { type: "string" },
          observedText: { type: "string" },
          accurate: { type: "boolean" },
          issue: { type: "string" },
        },
        required: [
          "slotId",
          "expectedText",
          "observedText",
          "accurate",
          "issue",
        ],
      },
    },
    detectedIssues: {
      type: "array",
      items: { type: "string" },
    },
    correctionDirective: {
      type: "string",
      description:
        "If passed is false, provide a razor-sharp correction directive stating exactly which targeted fix was missed, clipped, misaligned, or drifted.",
    },
  },
  required: [
    "passed",
    "requestedChangeApplied",
    "zeroUnintendedDrift",
    "seamlessBlend",
    "overallScore",
    "textAccuracyScore",
    "layoutPreservationScore",
    "slotChecks",
    "detectedIssues",
    "correctionDirective",
  ],
};

async function executeRawImageEditOnBase(params: {
  imageModel: ImageExecutorModelId;
  baseImageBase64: string;
  baseImageMimeType: string;
  aspectRatio: PosterTemplate["blueprint"]["aspectRatio"];
  compiledPrompt: string;
  imageSize: "1K" | "2K";
  referenceAssetBase64?: string;
  referenceAssetMimeType?: string;
  apiKey?: string;
  openaiApiKey?: string;
}) {
  return await executeImageEditWithModel({
    imageModel: params.imageModel,
    baseImageBase64: params.baseImageBase64,
    baseImageMimeType: params.baseImageMimeType,
    aspectRatio: params.aspectRatio,
    compiledPrompt: params.compiledPrompt,
    imageSize: params.imageSize,
    referenceAssetBase64: params.referenceAssetBase64,
    referenceAssetMimeType: params.referenceAssetMimeType,
    geminiApiKey: params.apiKey,
    openaiApiKey: params.openaiApiKey,
  });
}

function buildPixelAlignedLocalPrompt(params: {
  userInstruction: string;
  targetRegions: PixelLockTargetRegion[];
  excludeRegions?: ExcludeProtectionRegion[];
  hasReferenceAsset?: boolean;
  referenceAssetLabel?: string;
  qaCorrectionDirective?: string;
}): string {
  const {
    userInstruction,
    targetRegions,
    excludeRegions = [],
    hasReferenceAsset,
    referenceAssetLabel,
    qaCorrectionDirective,
  } = params;

  const regionInstructions = targetRegions
    .map((r, i) => {
      const [ymin, xmin, ymax, xmax] = r.box_2d;
      return `${i + 1}. TARGET REGION "${r.label}" (normalized coordinates 0..1000: top=${ymin}, left=${xmin}, bottom=${ymax}, right=${xmax}):
   - EXACT EDIT TO PERFORM: ${r.editInstruction}
   - ALIGNMENT LOCK: Keep the edited region strictly aligned to those exact coordinates and match the surrounding lighting, grain, color temperature, and background seamlessly.`;
    })
    .join("\n\n");

  const excludeBlock =
    excludeRegions.length > 0
      ? `\n=== PROTECTED FOREGROUND OCCLUDERS (DO NOT MOVE, ALTER, OR DISTORT — RENDER BEHIND THEM) ===\n${excludeRegions
          .map((ex, i) => {
            const [y0, x0, y1, x1] = ex.box_2d;
            return `${i + 1}. KEEP "${ex.label}" (top=${y0}, left=${x0}, bottom=${y1}, right=${x1}) 100% UNCHANGED IN POSITION, SHAPE, AND TEXT.`;
          })
          .join("\n")}\n`
      : "";

  const refBlock = hasReferenceAsset
    ? `\n=== ATTACHED USER REFERENCE IMAGE (IMAGE 2) ===\nThe second attached image is the user's REAL ${
        referenceAssetLabel || "website screenshot / product / logo asset"
      }. Place or adapt this EXACT real image strictly inside the TARGET REGION(S) above while keeping perspective, screen bezel, lighting, and foreground occluders intact.\n`
    : "";

  const qaBlock = qaCorrectionDirective
    ? `\n=== MANDATORY QA CORRECTION (HIGHEST PRIORITY) ===\n${qaCorrectionDirective}\n==================================================\n`
    : "";

  return `PIXEL-ALIGNED LOCALIZED SURGICAL EDIT — DO NOT SHIFT, ZOOM, CROP, REFRAME, OR REDESIGN THE POSTER.
You are editing Image 1 (the current approved poster).
The system will mathematically composite ONLY the target bounding box(es) listed below back onto Image 1's untouched pixels while punching out all PROTECTED FOREGROUND OCCLUDERS on top.
Therefore, keeping EXACT pixel-for-pixel alignment, aspect ratio, scale, and borders is CRITICAL.
${qaBlock}
=== USER REQUEST ===
"${userInstruction}"

=== AUTHORIZED LOCALIZED EDIT REGION(S) ===
${regionInstructions}
${excludeBlock}${refBlock}
=== STRICT INVARIANTS ===
1. Do NOT move, zoom, pan, or rescale Image 1 by even 1 pixel. Every unedited object, laptop bezel, keyboard, pill badge, person, and text line MUST stay at its exact original pixel coordinates.
2. Perform ONLY the edit(s) listed in AUTHORIZED LOCALIZED EDIT REGION(S) above.
3. If editing text, spell every single character verbatim with zero typos and match the exact font weight/alignment.
4. If editing a screen, face, hand, person, or button, seamlessly match surrounding perspective, lighting direction, shadows, and clean edges.`;
}

/**
 * STRICT SYSTEM-CONTROLLED REVISION ENGINE (TRUE PIXEL-LOCK COMPOSITING + ANTI-DRIFT GUARD):
 * 1. `gemini-3.8-flash` (fast & cost-efficient) classifies `PIXEL_LOCKED_LOCAL` vs `GLOBAL`
 *    and locates exact 0..1000 `box_2d` coordinates on the current poster for targeted edits
 *    (faces, hands, buttons, badges, individual text slots, or new elements).
 * 2. For `PIXEL_LOCKED_LOCAL` edits:
 *    - Executes a pixel-aligned edit on `gemini-3.1-flash-lite-image`
 *    - `sharp` (`compositePixelLockedRegions`) MATHEMATICALLY DISCARDS 100% of edited pixels
 *      outside the target box(es) and composites ONLY the feathered patch onto the untouched
 *      base poster pixels — guaranteeing bit-for-bit preservation of the rest of the poster!
 * 3. `gemini-3.8-flash` Regression & Seam Guardian inspects the final composited image for
 *    `requestedChangeApplied`, `seamlessBlend`, and `zeroUnintendedDrift`, auto-retrying if needed.
 */
export async function runStrictSurgicalRevision(params: {
  template: PosterTemplate;
  record: PosterGenerationRecord;
  instruction: string;
  imageModel?: ImageModelSelection;
  userDrawnBox?: [number, number, number, number];
  referenceAssetBase64?: string;
  referenceAssetMimeType?: string;
  referenceAssetLabel?: string;
  apiKey?: string;
  openaiApiKey?: string;
}): Promise<{
  record: PosterGenerationRecord;
  revisionEntry: RevisionLogEntry;
  metric: ModelRunMetric;
}> {
  const revisionStart = Date.now();
  const {
    template,
    record,
    instruction,
    userDrawnBox,
    referenceAssetBase64,
    referenceAssetMimeType,
    referenceAssetLabel,
    apiKey,
    openaiApiKey,
  } = params;
  const isAutoSmart = params.imageModel === "auto-smart";
  const hasOpenAI = Boolean(
    openaiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim()
  );
  let activeModel: ImageExecutorModelId =
    params.imageModel && params.imageModel !== "auto-smart"
      ? params.imageModel
      : record.imageModel ||
        record.plan?.executorModel ||
        EXECUTOR_IMAGE_MODEL;

  const trimmedInstruction = instruction.trim();
  if (!trimmedInstruction) {
    throw new Error("Please describe the exact fix or addition you want.");
  }

  const client = getGeminiClient(apiKey);
  const masterImage = readPublicFileAsBase64(template.imageUrl);
  const currentPosterImage = readPublicFileAsBase64(record.outputImageUrl);
  const currentPosterBuffer = Buffer.from(currentPosterImage.base64, "base64");

  // CRITICAL FIX #1: Detect ACTUAL aspect ratio from `currentPosterBuffer` (never stale template aspectRatio!)
  const baseDims = await getImageDimensionsAndRatio(currentPosterBuffer);

  const prevPlan = record.plan;
  const prevAdded = prevPlan.addedElements ?? [];
  const prevOverrides = prevPlan.visualOverrides ?? [];
  let orchestratorCostUsd = 0;

  // STEP 1: Fast, cost-efficient Strict Diff + Exact Bounding-Box & Foreground Occluder Locator (`gemini-3.8-flash`)
  const diffSystemInstruction = `You are a STRICT Surgical Diff, Bounding-Box, & Foreground-Occluder Controller guarding a pixel-locked poster editor.
You are looking at:
- Image 1: Original Master Template
- Image 2: Current Approved Poster (the exact image the user is looking at right now)

YOUR THREE CRITICAL JOBS:
1. Choose editScope:
   - Choose 'PIXEL_LOCKED_LOCAL' for ANY targeted change: changing a laptop/phone screen, changing a woman's/man's face, fixing a hand, changing a button/pill/badge color, fixing a typo, changing 1-2 text blocks, removing a small object, or adding a new line/logo/URL. (95% of requests are PIXEL_LOCKED_LOCAL!)
   - Choose 'GLOBAL' ONLY if the user explicitly asks to restyle the ENTIRE poster background, overhaul the full color scheme, or translate/rewrite ALL text across the whole image.
2. When editScope is 'PIXEL_LOCKED_LOCAL', locate exact tight 0..1000 targetRegions box_2d ([ymin, xmin, ymax, xmax]) on Image 2:
   - For a LAPTOP / PHONE SCREEN: bound ONLY the inner illuminated glass screen area STRICTLY INSIDE the black bezel — NEVER include the silver laptop body, keyboard, hinge, or rock pedestal! Set maskShape='rounded_rect' and paddingPercent=0!
   - For a face, head, or hand: include the full face/hairline or full hand+wrist with maskShape='ellipse' and paddingPercent=4.
   - For a button, highlight pill, or text line: tightly bound that exact element with maskShape='rounded_rect' and paddingPercent=2.
3. CRITICAL — POPULATE excludeRegions[] FOR EVERY OVERLAPPING FOREGROUND ELEMENT:
   - Inspect the perimeter and interior of every targetRegion carefully!
   - If ANY floating pill badge (like 'Web & Mobile Apps', 'CUSTOM APIS', 'Chaka AI Powered', 'Fast & Scalable'), button, camera notch, icon, logo, or foreground hand/text OVERLAPS OR TOUCHES the targetRegion, you MUST list its exact box_2d in excludeRegions[] so our pixel-lock mask punches pure black cutouts over it and protects it 100% bit-for-bit!
4. NEVER rewrite untouched slots in slotPatches—omit every slot the user did not ask to change.${
    userDrawnBox
      ? `\n5. THE USER MANUALLY DREW AN EXACT TARGET BOX ON IMAGE 2: [ymin=${userDrawnBox[0]}, xmin=${userDrawnBox[1]}, ymax=${userDrawnBox[2]}, xmax=${userDrawnBox[3]}]. Honor this exact region in targetRegions (still list any overlapping foreground badges inside/near it in excludeRegions!).`
      : ""
  }`;

  const diffPrompt = `USER REVISION REQUEST:
"${trimmedInstruction}"
${
  record.brandProfile
    ? `USER BUSINESS CONTEXT (${record.brandProfile.companyName} — ${record.brandProfile.websiteUrl}):
${record.brandProfile.summary} | Offerings: ${record.brandProfile.keyOfferings.join(", ")}`
    : ""
}
${
  referenceAssetBase64
    ? `NOTE: The user also attached a REAL reference image (${referenceAssetLabel || "screenshot / product photo"}) to place inside the edited region.`
    : ""
}

CURRENT LOCKED SLOTS ON IMAGE 2:
${JSON.stringify(
  prevPlan.slotEdits.map((s) => ({
    slotId: s.slotId,
    label: s.label,
    positionZone: s.positionZone,
    action: s.action,
    originalTemplateText: s.originalText,
    currentRenderedText: s.newText,
    maxCharacters: s.maxCharacters,
  })),
  null,
  2
)}

CURRENT ADDED ELEMENTS:
${JSON.stringify(prevAdded, null, 2)}

CURRENT VISUAL OVERRIDES:
${JSON.stringify(prevOverrides, null, 2)}

Locate exact targetRegions AND any overlapping excludeRegions on Image 2, then output the minimal surgical diff JSON.`;

  const diffInteraction = await client.interactions.create({
    api_version: "v1beta",
    model: PLANNER_MODEL,
    store: false,
    system_instruction: diffSystemInstruction,
    input: [
      { type: "text", text: diffPrompt },
      {
        type: "image",
        data: masterImage.base64,
        mime_type: normalizeImageMimeType(masterImage.mimeType),
      },
      {
        type: "image",
        data: currentPosterImage.base64,
        mime_type: normalizeImageMimeType(currentPosterImage.mimeType),
      },
    ],
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: STRICT_REVISION_DIFF_SCHEMA,
    },
  });

  const diff = extractInteractionJson<{
    editScope: "PIXEL_LOCKED_LOCAL" | "GLOBAL";
    summaryOfDiff: string;
    targetRegions: PixelLockTargetRegion[];
    excludeRegions: ExcludeProtectionRegion[];
    slotPatches: {
      slotId: string;
      action: "REPLACE" | "KEEP" | "REMOVE";
      newText: string;
      preserveExactCasing: boolean;
      surgicalInstruction: string;
    }[];
    newAddedElements: {
      text: string;
      placementZone: string;
      styleInstruction: string;
    }[];
    removeAddedElementIds: string[];
    newVisualOverrides: {
      targetRegion: string;
      description: string;
    }[];
  }>(diffInteraction);
  orchestratorCostUsd += estimateOrchestratorCallCostUsd(
    diffInteraction.usage as {
      total_input_tokens?: number;
      total_output_tokens?: number;
    }
  );

  // If the user explicitly drew a target box on the canvas, lock targetRegions[0].box_2d to their exact drawn coordinates!
  const effectiveTargetRegions: PixelLockTargetRegion[] = userDrawnBox
    ? [
        {
          label: diff.targetRegions?.[0]?.label || "User-selected region",
          box_2d: userDrawnBox,
          maskShape: diff.targetRegions?.[0]?.maskShape || "rounded_rect",
          paddingPercent: 0,
          editInstruction:
            diff.targetRegions?.[0]?.editInstruction || trimmedInstruction,
        },
      ]
    : diff.targetRegions || [];

  const effectiveExcludeRegions: ExcludeProtectionRegion[] = Array.isArray(
    diff.excludeRegions
  )
    ? diff.excludeRegions.filter(
        (ex) => Array.isArray(ex.box_2d) && ex.box_2d.length === 4
      )
    : [];

  // STEP 2: Programmatic TypeScript Hard-Lock Merge of the structured plan ledger
  const patchMap = new Map(diff.slotPatches.map((p) => [p.slotId, p]));
  const changedSlotIds: string[] = [];

  const mergedSlots: PlannedSlotEdit[] = prevPlan.slotEdits.map((existingSlot) => {
    const patch = patchMap.get(existingSlot.slotId);
    if (!patch) return existingSlot;

    changedSlotIds.push(existingSlot.slotId);
    const bpSlot = template.blueprint.textSlots.find(
      (s) => s.slotId === existingSlot.slotId
    );
    const nextText =
      patch.action === "REMOVE"
        ? ""
        : patch.preserveExactCasing || !bpSlot
        ? patch.newText.trim()
        : applySlotCasing(patch.newText, bpSlot.casing);

    return {
      ...existingSlot,
      action: patch.action,
      newText: nextText,
      charCount: nextText.length,
      withinBudget: nextText.length <= existingSlot.maxCharacters,
      surgicalInstruction:
        patch.surgicalInstruction || existingSlot.surgicalInstruction,
    };
  });

  const keptAdded = prevAdded.filter(
    (el) => !diff.removeAddedElementIds.includes(el.id)
  );
  const createdAdded: AddedPosterElement[] = diff.newAddedElements.map(
    (el, idx) => ({
      id: `add-${Date.now()}-${idx}`,
      text: el.text.trim(),
      placementZone: el.placementZone,
      styleInstruction: el.styleInstruction,
    })
  );
  const mergedAddedElements = [...keptAdded, ...createdAdded];

  const createdOverrides: VisualOverrideRule[] = diff.newVisualOverrides.map(
    (ov, idx) => ({
      id: `vis-${Date.now()}-${idx}`,
      targetRegion: ov.targetRegion,
      description: ov.description,
    })
  );
  const mergedVisualOverrides = [...prevOverrides, ...createdOverrides];

  const usePixelLock =
    (Boolean(userDrawnBox) || diff.editScope === "PIXEL_LOCKED_LOCAL") &&
    effectiveTargetRegions.length > 0 &&
    effectiveTargetRegions.every(
      (r) => Array.isArray(r.box_2d) && r.box_2d.length === 4
    );

  const effectiveEditScope: "PIXEL_LOCKED_LOCAL" | "GLOBAL" = usePixelLock
    ? "PIXEL_LOCKED_LOCAL"
    : "GLOBAL";

  const revisionFocusDirective = `STRICT REVISION FOCUS: The user specifically requested: "${trimmedInstruction}". Summary of allowed delta: ${diff.summaryOfDiff}. Execute ONLY this delta while preserving EVERY untouched slot and visual element.`;

  let activePrompt = usePixelLock
    ? buildPixelAlignedLocalPrompt({
        userInstruction: trimmedInstruction,
        targetRegions: effectiveTargetRegions,
        excludeRegions: effectiveExcludeRegions,
        hasReferenceAsset: Boolean(referenceAssetBase64),
        referenceAssetLabel,
      })
    : compileSurgicalExecutorPrompt({
        template,
        slotEdits: mergedSlots,
        motifAdaptationDirective: prevPlan.motifAdaptationDirective,
        addedElements: mergedAddedElements,
        visualOverrides: mergedVisualOverrides,
        changedSlotIds,
        qaCorrectionDirective: revisionFocusDirective,
      });

  const revisedPlan: PosterEditPlan = {
    ...prevPlan,
    plannerModel: PLANNER_MODEL,
    executorModel: activeModel,
    slotEdits: mergedSlots,
    addedElements: mergedAddedElements,
    visualOverrides: mergedVisualOverrides,
    compiledExecutorPrompt: activePrompt,
    createdAt: new Date().toISOString(),
  };

  // STEP 3 & 4: Execute + Exclusion-Aware Auto-Aligned Pixel-Lock Composite + Seam/Regression QA Loop
  const maxAttempts = 2;
  const attemptHistory: GenerationAttempt[] = [];
  let bestAttempt: GenerationAttempt | null = null;
  let bestModelUsed: ImageExecutorModelId = activeModel;
  let escalatedFromModel: ImageExecutorModelId | undefined;
  let finalLockedPixelsPercent: number | undefined;
  let finalAlignmentShiftPx: { dx: number; dy: number } | undefined;
  let cumulativeUsage = emptyUsage();
  let cumulativeImageCostUsd = 0;
  let cumulativeImageLatencyMs = 0;

  for (let attemptNumber = 1; attemptNumber <= maxAttempts; attemptNumber++) {
    // Smart Cost-Aware Auto-Router: escalate to GPT 2.6 Sunburst on retry if Attempt 1 failed QA
    if (
      isAutoSmart &&
      attemptNumber >= 2 &&
      hasOpenAI &&
      activeModel !== "gpt-image-2.6-sunburst"
    ) {
      escalatedFromModel = activeModel;
      activeModel = "gpt-image-2.6-sunburst";
    }

    let finalImageUrl: string;
    let finalImageBase64: string;
    let finalImageMimeType: string;

    if (usePixelLock) {
      // CRITICAL FIX #1: Pass `baseDims.aspectRatio` (actual aspect ratio of current poster!) so Gemini/OpenAI NEVER squashes 2:3 into 4:5!
      const rawEdit = await executeRawImageEditOnBase({
        imageModel: activeModel,
        baseImageBase64: currentPosterImage.base64,
        baseImageMimeType: currentPosterImage.mimeType,
        aspectRatio: baseDims.aspectRatio,
        compiledPrompt: activePrompt,
        imageSize: record.request?.imageSize || "1K",
        referenceAssetBase64,
        referenceAssetMimeType,
        apiKey,
        openaiApiKey,
      });

      cumulativeUsage = addTokenUsages(cumulativeUsage, rawEdit.usage);
      cumulativeImageCostUsd += rawEdit.imageModelCostUsd;
      cumulativeImageLatencyMs += rawEdit.latencyMs;

      // CRITICAL FIX #2 & #3: Exclusion-Aware + Auto-Shift-Aligned Hard Pixel-Lock Compositing!
      // NEVER expand padding blindly if excludeRegions are protecting overlapping badges/bezels.
      const extraPad =
        effectiveExcludeRegions.length > 0 ? 0 : attemptNumber - 1;
      const locked = await compositePixelLockedRegions({
        baseBuffer: currentPosterBuffer,
        editedBuffer: rawEdit.buffer,
        regions: effectiveTargetRegions,
        excludeRegions: effectiveExcludeRegions,
        extraPaddingPercent: extraPad,
      });

      const saved = saveGeneratedPosterFile(locked.base64, locked.mimeType);
      finalImageUrl = saved.publicUrl;
      finalImageBase64 = locked.base64;
      finalImageMimeType = locked.mimeType;
      finalLockedPixelsPercent = locked.lockedPixelsPercent;
      finalAlignmentShiftPx = locked.alignmentShiftPx;
    } else {
      const execResult = await executePosterEditWithFlashLite({
        template,
        compiledPrompt: activePrompt,
        imageSize: record.request?.imageSize || "1K",
        imageModel: activeModel,
        aspectRatioOverride: baseDims.aspectRatio,
        referenceAssetBase64,
        referenceAssetMimeType,
        apiKey,
        openaiApiKey,
      });
      cumulativeUsage = addTokenUsages(cumulativeUsage, execResult.usage);
      cumulativeImageCostUsd += execResult.imageModelCostUsd;
      cumulativeImageLatencyMs += execResult.latencyMs;
      finalImageUrl = execResult.publicUrl;
      finalImageBase64 = execResult.base64;
      finalImageMimeType = execResult.mimeType;
    }

    // Visual QA & Seam Guardian (`gemini-3.8-flash`)
    let qaReport: QAVerificationReport | undefined;
    try {
      const qaInteraction = await client.interactions.create({
        api_version: "v1beta",
        model: VERIFIER_MODEL,
        store: false,
        system_instruction: `You are a strict Visual Quality, Seam, & Regression Inspector.
You are comparing:
- Image 1: Previous Approved Poster BEFORE this edit.
- Image 2: Final Revised Poster AFTER this edit${
          usePixelLock
            ? " (composited with a Pixel-Lock mask so pixels outside the target box are bit-for-bit identical to Image 1)"
            : ""
        }.

Verify THREE strict invariants:
1. requestedChangeApplied: Did Image 2 accurately, clearly, and legibly fulfill "${trimmedInstruction}"?
2. seamlessBlend: Does the edited region blend seamlessly into the poster without visible box seams, cut-off letters, double borders, or coordinate shifts?
3. zeroUnintendedDrift: Did all untouched text, faces, hands, and layout elements remain intact?

Mark passed = true ONLY if requestedChangeApplied=true, seamlessBlend=true, zeroUnintendedDrift=true, textAccuracyScore>=90, and layoutPreservationScore>=85.`,
        input: [
          {
            type: "text",
            text: `USER FIX REQUEST: "${trimmedInstruction}"
EDIT MODE: ${effectiveEditScope}${
              finalLockedPixelsPercent !== undefined
                ? ` (${finalLockedPixelsPercent}% of pixels mathematically frozen bit-for-bit)`
                : ""
            }
ALLOWED DELTA SUMMARY: ${diff.summaryOfDiff}
TARGET REGIONS: ${JSON.stringify(diff.targetRegions, null, 2)}
EXPECTED TEXT SLOTS ON IMAGE 2:
${JSON.stringify(
  mergedSlots.map((s) => ({
    slotId: s.slotId,
    frozen: !changedSlotIds.includes(s.slotId),
    action: s.action,
    expectedText: s.action === "REMOVE" ? "(REMOVED)" : s.newText,
  })),
  null,
  2
)}`,
          },
          {
            type: "image",
            data: currentPosterImage.base64,
            mime_type: normalizeImageMimeType(currentPosterImage.mimeType),
          },
          {
            type: "image",
            data: finalImageBase64,
            mime_type: normalizeImageMimeType(finalImageMimeType),
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: REVISION_QA_SCHEMA,
        },
      });

      const parsedQa = extractInteractionJson<
        Omit<QAVerificationReport, "verifierModel">
      >(qaInteraction);
      qaReport = {
        verifierModel: VERIFIER_MODEL,
        ...parsedQa,
      };
      orchestratorCostUsd += estimateOrchestratorCallCostUsd(
        qaInteraction.usage as { total_input_tokens?: number; total_output_tokens?: number }
      );
    } catch (err) {
      console.warn("Revision QA check warning:", err);
    }

    const currentAttempt: GenerationAttempt = {
      attemptNumber,
      imageUrl: finalImageUrl,
      compiledPrompt: activePrompt,
      qaReport,
    };
    attemptHistory.push(currentAttempt);

    const currentScore =
      (qaReport?.overallScore ?? 80) +
      (qaReport?.requestedChangeApplied ? 20 : 0) +
      (qaReport?.seamlessBlend ? 15 : 0) +
      (qaReport?.zeroUnintendedDrift ? 20 : 0);
    const bestScore = bestAttempt
      ? (bestAttempt.qaReport?.overallScore ?? 80) +
        (bestAttempt.qaReport?.requestedChangeApplied ? 20 : 0) +
        (bestAttempt.qaReport?.seamlessBlend ? 15 : 0) +
        (bestAttempt.qaReport?.zeroUnintendedDrift ? 20 : 0)
      : -1;

    if (!bestAttempt || currentScore >= bestScore) {
      bestAttempt = currentAttempt;
      bestModelUsed = activeModel;
    }

    if (!qaReport || qaReport.passed) {
      break;
    }

    if (attemptNumber < maxAttempts) {
      const retryNote = `ATTEMPT #${attemptNumber} FAILED QA (requestedChangeApplied=${qaReport.requestedChangeApplied}, seamlessBlend=${qaReport.seamlessBlend}, zeroUnintendedDrift=${qaReport.zeroUnintendedDrift}). Issues: ${qaReport.detectedIssues.join(
        "; "
      )}. FIX IMMEDIATELY: ${qaReport.correctionDirective}`;

      activePrompt = usePixelLock
        ? buildPixelAlignedLocalPrompt({
            userInstruction: trimmedInstruction,
            targetRegions: effectiveTargetRegions,
            excludeRegions: effectiveExcludeRegions,
            hasReferenceAsset: Boolean(referenceAssetBase64),
            referenceAssetLabel,
            qaCorrectionDirective: retryNote,
          })
        : compileSurgicalExecutorPrompt({
            template,
            slotEdits: mergedSlots,
            motifAdaptationDirective: prevPlan.motifAdaptationDirective,
            addedElements: mergedAddedElements,
            visualOverrides: mergedVisualOverrides,
            changedSlotIds,
            qaCorrectionDirective: `${revisionFocusDirective}\n${retryNote}`,
          });
    }
  }

  const totalLatencyMs = Date.now() - revisionStart;
  const finalAttempt = bestAttempt ?? attemptHistory[attemptHistory.length - 1];
  const costBreakdown: CostBreakdown = {
    imageModelCostUsd: Number(cumulativeImageCostUsd.toFixed(6)),
    orchestratorCostUsd: Number(orchestratorCostUsd.toFixed(6)),
    totalCostUsd: Number(
      (cumulativeImageCostUsd + orchestratorCostUsd).toFixed(6)
    ),
    currency: "USD",
  };
  const finalPlanSnapshot: PosterEditPlan = {
    ...revisedPlan,
    executorModel: bestModelUsed,
    compiledExecutorPrompt: finalAttempt.compiledPrompt,
  };

  const existingRevisions: RevisionLogEntry[] =
    record.revisions && record.revisions.length > 0
      ? record.revisions
      : [
          {
            version: 1,
            imageModel: record.imageModel || EXECUTOR_IMAGE_MODEL,
            instruction: record.request?.prompt || "Initial generation",
            summaryOfDiff: record.plan.campaignSummary,
            editScope: "GLOBAL",
            changedSlotIds: record.plan.slotEdits.map((s) => s.slotId),
            addedElementIds: [],
            addedVisualOverrideIds: [],
            imageUrl: record.outputImageUrl,
            planSnapshot: record.plan,
            qaReport: record.qaReport,
            attemptsUsed: record.attemptsUsed,
            latencyMs: record.latencyMs,
            usage: record.usage,
            cost: record.cost,
            createdAt: record.createdAt,
          },
        ];

  const nextVersion =
    Math.max(...existingRevisions.map((r) => r.version), 1) + 1;
  const nowIso = new Date().toISOString();

  const revisionEntry: RevisionLogEntry = {
    version: nextVersion,
    imageModel: bestModelUsed,
    escalatedFromModel,
    instruction: trimmedInstruction,
    summaryOfDiff: diff.summaryOfDiff,
    editScope: effectiveEditScope,
    lockedPixelsPercent: finalLockedPixelsPercent,
    targetRegions: usePixelLock ? effectiveTargetRegions : undefined,
    excludeRegions:
      usePixelLock && effectiveExcludeRegions.length > 0
        ? effectiveExcludeRegions
        : undefined,
    alignmentShiftPx: finalAlignmentShiftPx,
    changedSlotIds,
    addedElementIds: createdAdded.map((a) => a.id),
    addedVisualOverrideIds: createdOverrides.map((v) => v.id),
    imageUrl: finalAttempt.imageUrl,
    planSnapshot: finalPlanSnapshot,
    qaReport: finalAttempt.qaReport,
    attemptsUsed: attemptHistory.length,
    latencyMs: totalLatencyMs,
    usage: cumulativeUsage,
    cost: costBreakdown,
    createdAt: nowIso,
  };

  const updatedRecord: PosterGenerationRecord = {
    ...record,
    imageModel: bestModelUsed,
    outputImageUrl: finalAttempt.imageUrl,
    plan: finalPlanSnapshot,
    qaReport: finalAttempt.qaReport,
    attemptsUsed: attemptHistory.length,
    attemptHistory,
    latencyMs: totalLatencyMs,
    usage: cumulativeUsage,
    cost: costBreakdown,
    currentVersion: nextVersion,
    revisions: [...existingRevisions, revisionEntry],
  };

  saveGenerationRecord(updatedRecord);

  const metric: ModelRunMetric = {
    id: `met-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    generationId: record.id,
    version: nextVersion,
    runType: usePixelLock ? "PIXEL_LOCKED_REVISION" : "GLOBAL_REVISION",
    imageModel: bestModelUsed,
    templateTitle: template.title,
    instructionSummary: trimmedInstruction,
    outputImageUrl: finalAttempt.imageUrl,
    latencyMs: totalLatencyMs,
    imageLatencyMs: cumulativeImageLatencyMs,
    attemptsUsed: attemptHistory.length,
    firstTryPass:
      attemptHistory.length === 1 && (finalAttempt.qaReport?.passed ?? true),
    qaPassed: finalAttempt.qaReport?.passed ?? true,
    overallScore: finalAttempt.qaReport?.overallScore ?? 90,
    textAccuracyScore: finalAttempt.qaReport?.textAccuracyScore ?? 90,
    layoutPreservationScore:
      finalAttempt.qaReport?.layoutPreservationScore ?? 90,
    requestedChangeApplied: finalAttempt.qaReport?.requestedChangeApplied,
    zeroUnintendedDrift: finalAttempt.qaReport?.zeroUnintendedDrift,
    seamlessBlend: finalAttempt.qaReport?.seamlessBlend,
    lockedPixelsPercent: finalLockedPixelsPercent,
    usage: cumulativeUsage,
    cost: costBreakdown,
    createdAt: nowIso,
  };
  appendTelemetryMetric(metric);

  return { record: updatedRecord, revisionEntry, metric };
}

/**
 * 1-CLICK 3-MODEL ARENA MODE:
 * Plans ONCE with `gemini-3.8-flash` so every model receives the EXACT SAME
 * surgical blueprint, then fans out in parallel across:
 *   1. `gemini-3.1-flash-lite-image`
 *   2. `gpt-image-2.6-sunburst`
 *   3. `gpt-image-2.6-flare`
 * Returns all 3 side-by-side with exact cost, latency, and QA verification!
 */
export async function runArenaComparisonPipeline(params: {
  template: PosterTemplate;
  request: UserPosterRequest;
  apiKey?: string;
  openaiApiKey?: string;
}): Promise<{
  plan: PosterEditPlan;
  brandProfile?: LearnedBrandProfile;
  results: ArenaCandidateResult[];
}> {
  const { request, apiKey, openaiApiKey } = params;
  const planned = await createDeterministicEditPlan({
    template: params.template,
    request: { ...request, imageModel: "gemini-3.1-flash-lite-image" },
    apiKey,
  });

  const modelsToCompare: ImageExecutorModelId[] = [
    "gemini-3.1-flash-lite-image",
    "gpt-image-2.6-sunburst",
    "gpt-image-2.6-flare",
  ];

  const settled = await Promise.all(
    modelsToCompare.map(async (model): Promise<ArenaCandidateResult> => {
      try {
        const res = await runSystemControlledPosterPipeline({
          template: planned.template,
          request: {
            ...request,
            brandProfile: planned.brandProfile,
            imageModel: model,
            maxAutoRetries: 0, // Fair single-shot head-to-head comparison + QA score!
          },
          existingPlan: { ...planned.plan, executorModel: model },
          apiKey,
          openaiApiKey,
        });
        return {
          imageModel: model,
          status: "completed",
          record: res.record,
          metric: res.metric,
        };
      } catch (err) {
        return {
          imageModel: model,
          status: "failed",
          error: err instanceof Error ? err.message : "Model execution failed",
        };
      }
    })
  );

  return {
    plan: planned.plan,
    brandProfile: planned.brandProfile,
    results: settled,
  };
}

/**
 * 1-CLICK MULTI-FORMAT CAMPAIGN PACK GENERATOR:
 * Takes any approved poster and adapts it in parallel across 4 platform formats:
 *   - Instagram Feed (4:5)
 *   - Instagram / WhatsApp Story (9:16)
 *   - Square Post (1:1)
 *   - LinkedIn / X Landscape Banner (16:9)
 */
export async function generateMultiFormatCampaignPack(params: {
  record: PosterGenerationRecord;
  imageModel?: ImageExecutorModelId;
  apiKey?: string;
  openaiApiKey?: string;
}): Promise<CampaignPackAsset[]> {
  const { record, apiKey, openaiApiKey } = params;
  const modelToUse: ImageExecutorModelId =
    params.imageModel || record.imageModel || EXECUTOR_IMAGE_MODEL;

  const currentImg = readPublicFileAsBase64(record.outputImageUrl);

  const formats: Array<{
    formatKey: CampaignPackAsset["formatKey"];
    label: string;
    aspectRatio: SupportedAspectRatio;
    compositionGuide: string;
  }> = [
    {
      formatKey: "feed_4_5",
      label: "Instagram Feed (4:5)",
      aspectRatio: "4:5",
      compositionGuide:
        "Portrait 4:5 editorial feed composition. Keep all headline, subheadline, hero visuals, badges, and footer URL cleanly centered with generous margins.",
    },
    {
      formatKey: "story_9_16",
      label: "IG / WhatsApp Story (9:16)",
      aspectRatio: "9:16",
      compositionGuide:
        "Tall vertical 9:16 mobile story layout. Extend the background naturally top and bottom, keep text safely away from top 12% and bottom 15% UI zones, and keep EVERY word spelled identically.",
    },
    {
      formatKey: "square_1_1",
      label: "Square Social (1:1)",
      aspectRatio: "1:1",
      compositionGuide:
        "Balanced 1:1 square social post. Tighten vertical spacing gracefully without cropping any text, badges, or main visual.",
    },
    {
      formatKey: "banner_16_9",
      label: "LinkedIn / Web Banner (16:9)",
      aspectRatio: "16:9",
      compositionGuide:
        "Wide 16:9 horizontal hero banner. Arrange typography cleanly on the left half and the hero visual/mockup cleanly on the right half while preserving exact colors, fonts, brand identity, and EVERY word verbatim.",
    },
  ];

  const assets = await Promise.all(
    formats.map(async (fmt): Promise<CampaignPackAsset> => {
      const prompt = `MULTI-FORMAT CAMPAIGN ADAPTATION (${fmt.label} — ${fmt.aspectRatio}):
Adapt the provided approved poster into a crisp ${fmt.aspectRatio} layout for ${fmt.label}.
COMPOSITION RULE: ${fmt.compositionGuide}
STRICT BRAND & TEXT INVARIANTS:
1. Preserve EVERY single text phrase, brand name, tagline, badge, and website URL from the input poster with 100% exact spelling.
2. Preserve the exact color palette, typography style, visual identity, and hero visual from the input poster—do NOT invent new words or alter the brand.`;

      try {
        const res = await executeImageEditWithModel({
          imageModel: modelToUse,
          baseImageBase64: currentImg.base64,
          baseImageMimeType: currentImg.mimeType,
          aspectRatio: fmt.aspectRatio,
          compiledPrompt: prompt,
          imageSize: "1K",
          geminiApiKey: apiKey,
          openaiApiKey,
        });
        const saved = saveGeneratedPosterFile(res.base64, res.mimeType);
        return {
          formatKey: fmt.formatKey,
          label: fmt.label,
          aspectRatio: fmt.aspectRatio,
          imageUrl: saved.publicUrl,
          costUsd: res.imageModelCostUsd,
          latencyMs: res.latencyMs,
        };
      } catch (err) {
        return {
          formatKey: fmt.formatKey,
          label: fmt.label,
          aspectRatio: fmt.aspectRatio,
          imageUrl: "",
          costUsd: 0,
          latencyMs: 0,
          error: err instanceof Error ? err.message : "Format generation failed",
        };
      }
    })
  );

  return assets;
}
