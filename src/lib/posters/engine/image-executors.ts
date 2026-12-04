import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import { pooledGeminiClient } from "../../ai-keys";
import { errInfo, log } from "../../syslog";
import {
  ImageExecutorModelId,
  SupportedAspectRatio,
  TokenUsageBreakdown,
} from "./types";

export interface ImageModelCatalogEntry {
  id: ImageExecutorModelId;
  displayName: string;
  shortName: string;
  provider: "Google" | "OpenAI";
  tagline: string;
  ratesPer1M: {
    textInputUsd: number;
    imageInputUsd: number;
    imageOutputUsd: number;
  };
}

export const IMAGE_MODEL_CATALOG: Record<
  ImageExecutorModelId,
  ImageModelCatalogEntry
> = {
  "gemini-3.1-flash-lite-image": {
    id: "gemini-3.1-flash-lite-image",
    displayName: "Gemini 3.1 Flash Lite Image",
    shortName: "Gemini Flash Lite",
    provider: "Google",
    tagline: "Ultra-fast & low input cost (Nano Banana 2 Lite)",
    ratesPer1M: {
      textInputUsd: 0.25,
      imageInputUsd: 0.25,
      imageOutputUsd: 30.0,
    },
  },
  "gpt-image-2.6-sunburst": {
    id: "gpt-image-2.6-sunburst",
    displayName: "GPT Image 2.6 Sunburst",
    shortName: "GPT 2.6 Sunburst",
    provider: "OpenAI",
    tagline: "High precision, complex layouts & edit consistency",
    ratesPer1M: {
      textInputUsd: 5.0,
      imageInputUsd: 8.0,
      imageOutputUsd: 30.0,
    },
  },
  "gpt-image-2.6-flare": {
    id: "gpt-image-2.6-flare",
    displayName: "GPT Image 2.6 Flare",
    shortName: "GPT 2.6 Flare",
    provider: "OpenAI",
    tagline: "Low-latency rapid editing & iteration",
    ratesPer1M: {
      textInputUsd: 5.0,
      imageInputUsd: 8.0,
      imageOutputUsd: 30.0,
    },
  },
};

export const IMAGE_MODEL_LIST: ImageModelCatalogEntry[] = [
  IMAGE_MODEL_CATALOG["gemini-3.1-flash-lite-image"],
  IMAGE_MODEL_CATALOG["gpt-image-2.6-sunburst"],
  IMAGE_MODEL_CATALOG["gpt-image-2.6-flare"],
];

/**
 * Estimates orchestrator (`gemini-3.8-flash`) cost from Interaction usage.
 * Standard Flash-class rates: ~$0.30 / 1M input, ~$2.50 / 1M output.
 */
export function estimateOrchestratorCallCostUsd(usage?: {
  total_input_tokens?: number;
  total_output_tokens?: number;
  input_tokens?: number;
  output_tokens?: number;
}): number {
  const inTok = usage?.total_input_tokens ?? usage?.input_tokens ?? 1200;
  const outTok = usage?.total_output_tokens ?? usage?.output_tokens ?? 450;
  return (inTok * 0.3 + outTok * 2.5) / 1_000_000;
}

export function calculateImageModelCostUsd(
  model: ImageExecutorModelId,
  usage: TokenUsageBreakdown
): number {
  const rates = IMAGE_MODEL_CATALOG[model].ratesPer1M;
  const cost =
    (usage.textInputTokens * rates.textInputUsd +
      usage.imageInputTokens * rates.imageInputUsd +
      usage.imageOutputTokens * rates.imageOutputUsd) /
    1_000_000;
  return Number(cost.toFixed(6));
}

function normalizeMime(mime: string): "image/png" | "image/jpeg" | "image/webp" {
  const lower = (mime || "").toLowerCase();
  if (lower.includes("jpeg") || lower.includes("jpg")) return "image/jpeg";
  if (lower.includes("webp")) return "image/webp";
  return "image/png";
}

function mapAspectRatioToOpenAISize(
  aspectRatio: SupportedAspectRatio
): "1024x1024" | "1024x1536" | "1536x1024" | "auto" {
  if (aspectRatio === "1:1") return "1024x1024";
  if (
    aspectRatio === "2:3" ||
    aspectRatio === "3:4" ||
    aspectRatio === "4:5" ||
    aspectRatio === "9:16"
  ) {
    return "1024x1536";
  }
  if (
    aspectRatio === "3:2" ||
    aspectRatio === "4:3" ||
    aspectRatio === "5:4" ||
    aspectRatio === "16:9"
  ) {
    return "1536x1024";
  }
  return "auto";
}

type CanvasFit = { bytes: Buffer; mime: "image/png" | "image/jpeg"; ext: "png" | "jpg"; padded: boolean; sides: string; crop: { left: number; top: number; width: number; height: number }; canvas: { w: number; h: number }; orig: { w: number; h: number } };

/** Puts the whole design on GPT's canvas (no squashing, no cropping), filling the rest by stretching its edges. */
async function fitOnCanvas(input: Buffer, size: string): Promise<CanvasFit> {
  const meta = await sharp(input).metadata();
  const ow = meta.width || 1024;
  const oh = meta.height || 1024;
  const m = /^(\d+)x(\d+)$/.exec(size);
  const cw = m ? Number(m[1]) : ow;
  const ch = m ? Number(m[2]) : oh;
  const s = Math.min(cw / ow, ch / oh);
  const w = Math.min(cw, Math.round(ow * s));
  const h = Math.min(ch, Math.round(oh * s));
  const left = Math.floor((cw - w) / 2);
  const top = Math.floor((ch - h) / 2);
  const padded = cw - w > 4 || ch - h > 4;
  if (!m || !padded) {
    return { bytes: input, mime: meta.format === "png" ? "image/png" : "image/jpeg", ext: meta.format === "png" ? "png" : "jpg", padded: false, sides: "", crop: { left: 0, top: 0, width: cw, height: ch }, canvas: { w: cw, h: ch }, orig: { w: ow, h: oh } };
  }
  const bytes = await sharp(input)
    .removeAlpha()
    .resize(w, h, { fit: "fill" })
    .extend({ left, right: cw - w - left, top, bottom: ch - h - top, extendWith: "copy" })
    .png()
    .toBuffer();
  return { bytes, mime: "image/png", ext: "png", padded: true, sides: ch - h > cw - w ? "above and below" : "left and right", crop: { left, top, width: w, height: h }, canvas: { w: cw, h: ch }, orig: { w: ow, h: oh } };
}

/** Cuts the design's area back out of GPT's result, at the design's own size. */
async function cutBack(out: Buffer, fit: CanvasFit): Promise<Buffer> {
  const meta = await sharp(out).metadata();
  const W = meta.width || fit.canvas.w;
  const H = meta.height || fit.canvas.h;
  const sx = W / fit.canvas.w;
  const sy = H / fit.canvas.h;
  const left = Math.max(0, Math.round(fit.crop.left * sx));
  const top = Math.max(0, Math.round(fit.crop.top * sy));
  const width = Math.min(W - left, Math.round(fit.crop.width * sx));
  const height = Math.min(H - top, Math.round(fit.crop.height * sy));
  return sharp(out)
    .extract({ left, top, width, height })
    .resize(fit.orig.w, fit.orig.h, { fit: "fill", kernel: "lanczos3" })
    .jpeg({ quality: 95, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
}

export interface ImageExecutionResult {
  buffer: Buffer;
  base64: string;
  mimeType: string;
  latencyMs: number;
  usage: TokenUsageBreakdown;
  imageModelCostUsd: number;
}

/**
 * Unified Image Editing Executor supporting:
 * - Google `gemini-3.1-flash-lite-image` (Interactions API v1beta)
 * - OpenAI `gpt-image-2.6-sunburst` (Images Edits API /v1/images/edits)
 * - OpenAI `gpt-image-2.6-flare` (Images Edits API /v1/images/edits)
 *
 * Returns raw edited pixels, exact latency, token breakdown, and exact USD cost.
 */
/** Knotfy: every paint is logged (model, size, time, cost, or the exact error) in Admin → Logs. */
export async function executeImageEditWithModel(params: Parameters<typeof paintImage>[0]): Promise<ImageExecutionResult> {
  const t = Date.now();
  const what = { model: params.imageModel, size: params.imageSize, aspect: params.aspectRatio, withPhoto: !!params.referenceAssetBase64 };
  log("paint", "info", `${params.imageModel} painting…`, what);
  try {
    const r = await paintImage(params);
    log("paint", "info", `${params.imageModel} done`, { ...what, costUsd: r.imageModelCostUsd }, Date.now() - t);
    return r;
  } catch (e) {
    log("paint", "error", `${params.imageModel} failed`, { ...what, error: errInfo(e) }, Date.now() - t);
    throw e;
  }
}

async function paintImage(params: {
  imageModel: ImageExecutorModelId;
  baseImageBase64: string;
  baseImageMimeType: string;
  aspectRatio: SupportedAspectRatio;
  compiledPrompt: string;
  imageSize: "1K" | "2K";
  referenceAssetBase64?: string;
  referenceAssetMimeType?: string;
  geminiApiKey?: string;
  openaiApiKey?: string;
}): Promise<ImageExecutionResult> {
  const {
    imageModel,
    baseImageBase64,
    baseImageMimeType,
    aspectRatio,
    compiledPrompt,
    imageSize,
    referenceAssetBase64,
    referenceAssetMimeType,
    geminiApiKey,
    openaiApiKey,
  } = params;

  const startedAt = Date.now();

  if (imageModel === "gemini-3.1-flash-lite-image") {
    // Knotfy: a key passed in is used as-is; otherwise the key pool (Admin → AI keys).
    const client = geminiApiKey?.trim() ? new GoogleGenAI({ apiKey: geminiApiKey.trim(), apiVersion: "v1beta" }) : pooledGeminiClient();
    const inputParts: Array<
      | { type: "text"; text: string }
      | {
          type: "image";
          data: string;
          mime_type: "image/png" | "image/jpeg" | "image/webp";
        }
    > = [
      { type: "text", text: compiledPrompt },
      {
        type: "image",
        data: baseImageBase64,
        mime_type: normalizeMime(baseImageMimeType),
      },
    ];

    if (referenceAssetBase64) {
      inputParts.push({
        type: "image",
        data: referenceAssetBase64,
        mime_type: normalizeMime(referenceAssetMimeType || "image/png"),
      });
    }

    const interaction = await client.interactions.create({
      api_version: "v1beta",
      model: "gemini-3.1-flash-lite-image",
      store: false,
      input: inputParts,
      response_format: {
        type: "image",
        mime_type: "image/jpeg",
        aspect_ratio: aspectRatio,
        image_size: imageSize,
      },
    });

    const latencyMs = Date.now() - startedAt;

    let outBase64: string | undefined = interaction.output_image?.data;
    let outMimeType: string =
      interaction.output_image?.mime_type || "image/jpeg";

    if (!outBase64 && Array.isArray(interaction.steps)) {
      for (const step of interaction.steps) {
        if (step.type === "model_output" && Array.isArray(step.content)) {
          for (const part of step.content) {
            if (part.type === "image" && part.data) {
              outBase64 = part.data;
              outMimeType = part.mime_type || "image/jpeg";
            }
          }
        }
      }
    }

    if (!outBase64) {
      throw new Error(
        `gemini-3.1-flash-lite-image did not return an edited image. Text output: ${
          interaction.output_text || "none"
        }`
      );
    }

    const rawUsage = interaction.usage as
      | {
          total_input_tokens?: number;
          total_output_tokens?: number;
          total_tokens?: number;
          input_tokens_by_modality?: Array<{
            modality?: string;
            tokens?: number;
          }>;
          output_tokens_by_modality?: Array<{
            modality?: string;
            tokens?: number;
          }>;
        }
      | undefined;

    let textIn = 0;
    let imageIn = 0;
    let imageOut = 0;
    let estimated = false;

    if (rawUsage) {
      if (Array.isArray(rawUsage.input_tokens_by_modality)) {
        for (const m of rawUsage.input_tokens_by_modality) {
          if ((m.modality || "").toLowerCase().includes("image")) {
            imageIn += m.tokens || 0;
          } else {
            textIn += m.tokens || 0;
          }
        }
      } else if (typeof rawUsage.total_input_tokens === "number") {
        // Input price is identical ($0.25/1M) for both text and image on Gemini 3.1 Flash Lite Image
        const estText = Math.min(
          rawUsage.total_input_tokens,
          Math.ceil(compiledPrompt.length / 4)
        );
        textIn = estText;
        imageIn = Math.max(0, rawUsage.total_input_tokens - estText);
      }

      if (typeof rawUsage.total_output_tokens === "number" && rawUsage.total_output_tokens > 0) {
        imageOut = rawUsage.total_output_tokens;
      } else {
        imageOut = imageSize === "2K" ? 1680 : 1120;
        estimated = true;
      }
    } else {
      textIn = Math.ceil(compiledPrompt.length / 4);
      imageIn = 258;
      imageOut = imageSize === "2K" ? 1680 : 1120;
      estimated = true;
    }

    const usage: TokenUsageBreakdown = {
      textInputTokens: textIn,
      imageInputTokens: imageIn,
      imageOutputTokens: imageOut,
      totalTokens: textIn + imageIn + imageOut,
      estimated,
    };

    return {
      buffer: Buffer.from(outBase64, "base64"),
      base64: outBase64,
      mimeType: outMimeType,
      latencyMs,
      usage,
      imageModelCostUsd: calculateImageModelCostUsd(imageModel, usage),
    };
  }

  // OpenAI GPT Image 2.6 Sunburst / GPT Image 2.6 Flare via /v1/images/edits
  const resolvedOpenAIKey =
    openaiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim();

  if (!resolvedOpenAIKey) {
    throw new Error(
      `Missing OPENAI_API_KEY for ${imageModel}. Paste your OpenAI API key in the top bar or set OPENAI_API_KEY in .env.local.`
    );
  }

  // GPT Image only paints on 1024x1024, 1024x1536 or 1536x1024. A 4:5 design sent as-is comes back
  // re-laid-out on a 2:3 canvas, so nothing lines up with the original any more. Instead the design is
  // placed on the canvas whole (edges stretched outward to fill), and the same area is cut back out of
  // the result: the output has the design's exact shape and layout.
  const size = mapAspectRatioToOpenAISize(aspectRatio);
  const fit = await fitOnCanvas(Buffer.from(baseImageBase64, "base64"), size);
  const imageBytes = fit.bytes;
  const promptToSend = fit.padded
    ? `${compiledPrompt}\n\nCANVAS NOTE: plain margins were added ${fit.sides} of the design only to fit the canvas; they are cut off afterwards. Keep every element of the design exactly where it is, at the same size. Do not move anything into the margins.`
    : compiledPrompt;
  const form = new FormData();
  form.append("model", imageModel);
  if (referenceAssetBase64) {
    // OpenAI GPT Image /v1/images/edits accepts multiple images using image[]
    const refMime = normalizeMime(referenceAssetMimeType || "image/png");
    const refExt =
      refMime === "image/jpeg"
        ? "jpg"
        : refMime === "image/webp"
        ? "webp"
        : "png";
    const refBytes = Buffer.from(referenceAssetBase64, "base64");
    form.append(
      "image[]",
      new Blob([new Uint8Array(imageBytes)], { type: fit.mime }),
      `base_poster.${fit.ext}`
    );
    form.append(
      "image[]",
      new Blob([refBytes], { type: refMime }),
      `user_reference.${refExt}`
    );
  } else {
    form.append(
      "image",
      new Blob([new Uint8Array(imageBytes)], { type: fit.mime }),
      `reference.${fit.ext}`
    );
  }
  form.append("prompt", promptToSend);
  form.append("size", size);
  form.append("quality", imageSize === "2K" ? "high" : "medium");
  form.append("output_format", "jpeg");

  const openAiRes = await fetch("https://api.openai.com/v1/images/edits", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resolvedOpenAIKey}`,
    },
    body: form,
  });

  const latencyMs = Date.now() - startedAt;

  if (!openAiRes.ok) {
    const errBody = await openAiRes.text();
    let message = `OpenAI ${imageModel} error (${openAiRes.status})`;
    try {
      const parsedErr = JSON.parse(errBody) as { error?: { message?: string } };
      if (parsedErr.error?.message) {
        message = `OpenAI ${imageModel} (${openAiRes.status}): ${parsedErr.error.message}`;
      }
    } catch {
      if (errBody) message = `${message}: ${errBody.slice(0, 300)}`;
    }
    throw new Error(message);
  }

  const payload = (await openAiRes.json()) as {
    data?: Array<{ b64_json?: string; url?: string }>;
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      total_tokens?: number;
      input_tokens_details?: {
        text_tokens?: number;
        image_tokens?: number;
      };
    };
  };

  let outBase64 = payload.data?.[0]?.b64_json;
  if (!outBase64 && payload.data?.[0]?.url) {
    const imgRes = await fetch(payload.data[0].url);
    const arr = await imgRes.arrayBuffer();
    outBase64 = Buffer.from(arr).toString("base64");
  }

  if (!outBase64) {
    throw new Error(`OpenAI ${imageModel} returned no image data.`);
  }
  outBase64 = (await cutBack(Buffer.from(outBase64, "base64"), fit)).toString("base64");

  let textIn = 0;
  let imageIn = 0;
  let imageOut = 0;
  let estimated = false;

  if (payload.usage) {
    textIn =
      payload.usage.input_tokens_details?.text_tokens ??
      Math.ceil(compiledPrompt.length / 4);
    imageIn =
      payload.usage.input_tokens_details?.image_tokens ??
      Math.max(0, (payload.usage.input_tokens ?? 0) - textIn);
    imageOut = payload.usage.output_tokens ?? 1056;
  } else {
    textIn = Math.ceil(compiledPrompt.length / 4);
    imageIn = 384;
    imageOut = imageSize === "2K" ? 4160 : 1056;
    estimated = true;
  }

  const usage: TokenUsageBreakdown = {
    textInputTokens: textIn,
    imageInputTokens: imageIn,
    imageOutputTokens: imageOut,
    totalTokens: textIn + imageIn + imageOut,
    estimated,
  };

  return {
    buffer: Buffer.from(outBase64, "base64"),
    base64: outBase64,
    mimeType: "image/jpeg",
    latencyMs,
    usage,
    imageModelCostUsd: calculateImageModelCostUsd(imageModel, usage),
  };
}
