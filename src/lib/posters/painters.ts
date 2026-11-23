import "server-only";

/**
 * Image "painters" for repaints, cheapest first. The poster engine decides what to change and checks the
 * result; a painter only edits the crop it is given.
 *
 * 1. Qwen-Image-Edit-2511 + 4-step Lightning on our free Hugging Face ZeroGPU Space (image-edit-space/).
 *    Free, ~6-13 s, limited by the account's daily GPU time.
 * 2. Paid backups, only for paying customers: Gemini image, then OpenAI GPT Image.
 */

export type Painter = { id: string; provider: "qwen" | "gemini" | "openai"; model: string; costUsd: number; seed?: number };
export type Painted = { png: Buffer; painter: Painter };

export const qwenOn = () => !!process.env.IMAGE_EDIT_URL && !!process.env.IMAGE_EDIT_KEY;
const geminiOn = () => !!process.env.GEMINI_API_KEY;
const openaiOn = () => !!process.env.OPENAI_API_KEY;
export const paintersOn = () => qwenOn() || geminiOn() || openaiOn();

// Typical cost of one crop edit, measured in the poster-maker telemetry (USD).
const COST = { gemini_lite: 0.04, gemini_pro: 0.13, openai: 0.13 };
const LETTERING_GEMINI = () => process.env.GEMINI_LETTERING_MODEL || "gemini-3-pro-image";
const PIXELS_GEMINI = () => process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-lite-image";
const OPENAI_IMAGE = () => process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-sunburst";

/** Painters to try in order. Qwen gets several seeds (free); paid ones only when allowed. */
export function paintersFor(kind: "lettering" | "pixels", paid: boolean): Painter[] {
  const out: Painter[] = [];
  if (qwenOn()) for (const seed of kind === "lettering" ? [42, 7, 1234] : [42, 7]) out.push({ id: `qwen:${seed}`, provider: "qwen", model: "qwen-image-edit-2511-lightning", costUsd: 0, seed });
  if (paid && geminiOn()) out.push(kind === "lettering"
    ? { id: "gemini-pro", provider: "gemini", model: LETTERING_GEMINI(), costUsd: COST.gemini_pro }
    : { id: "gemini-lite", provider: "gemini", model: PIXELS_GEMINI(), costUsd: COST.gemini_lite });
  if (paid && openaiOn()) out.push({ id: "openai", provider: "openai", model: OPENAI_IMAGE(), costUsd: COST.openai });
  return out;
}

/**
 * Prompts differ per painter: Gemini spells well when shown the letters one by one, but Qwen draws that
 * spelled-out instruction into the image, so Qwen gets the plain words only.
 */
export function promptFor(p: Painter, job: { kind: "lettering" | "pixels"; oldText?: string; newText?: string; instruction: string }) {
  if (job.kind === "lettering") {
    const base = `This is a crop of a poster with stylised lettering that reads "${job.oldText ?? ""}". Replace that lettering with exactly "${job.newText}" (same spelling, letter case and punctuation as given).`;
    const keep = " Keep the same lettering style: letter shapes, weight, colours, decorations, size, alignment and position. Keep the background exactly as it is. Add no other text.";
    if (p.provider === "qwen") return base + keep;
    return base + ` Spelled letter by letter: ${(job.newText ?? "").split(/\s+/).filter(Boolean).map((w) => w.split("").join("-")).join(" / ")}. ` +
      "Every letter must be a real, readable letter: decorations may sit on or around letters but must never replace one." + keep;
  }
  return `Edit this image. Make only this change: ${job.instruction}. Never change what any object is: the same object keeps its type, shape, size and position, ` +
    "only the requested property changes. Keep everything else exactly as it is: composition, framing, perspective, colours, lighting, " +
    "textures and edges. Do not add any text, letters, logos or watermarks. Return the edited image with the same framing.";
}

export async function paint(p: Painter, image: Buffer, prompt: string): Promise<Buffer | null> {
  try {
    if (p.provider === "qwen") return await qwen(image, prompt, p.seed ?? 42);
    if (p.provider === "gemini") return await gemini(image, prompt, p.model);
    return await openai(image, prompt, p.model);
  } catch (e) {
    console.warn(`[painter] ${p.id} failed`, e);
    return null;
  }
}

/** Our Hugging Face Space (Gradio API): submit, then read the result stream. */
async function qwen(image: Buffer, prompt: string, seed: number) {
  const base = process.env.IMAGE_EDIT_URL!.replace(/\/$/, "");
  const auth: Record<string, string> = process.env.HF_TOKEN ? { Authorization: `Bearer ${process.env.HF_TOKEN}` } : {};
  const signal = AbortSignal.timeout(150_000); // a sleeping Space can take a minute to wake
  const submit = await fetch(`${base}/gradio_api/call/edit`, {
    method: "POST", signal, headers: { "Content-Type": "application/json", ...auth },
    body: JSON.stringify({ data: [image.toString("base64"), prompt, process.env.IMAGE_EDIT_KEY, 0, 0, seed] }),
  });
  if (!submit.ok) { console.warn("[painter] qwen submit", submit.status, (await submit.text()).slice(0, 200)); return null; }
  const { event_id } = (await submit.json()) as { event_id: string };
  const stream = await (await fetch(`${base}/gradio_api/call/edit/${event_id}`, { signal, headers: auth })).text();
  const event = [...stream.matchAll(/^event: (\w+)\ndata: (.*)$/gm)].pop();
  // "error" here is usually the free daily GPU time running out: the next painter takes over.
  if (!event || event[1] !== "complete") { console.warn("[painter] qwen", stream.slice(-300)); return null; }
  return Buffer.from((JSON.parse(event[2]) as string[])[0], "base64");
}

async function gemini(image: Buffer, prompt: string, model: string) {
  const api = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
  const res = await fetch(`${api}/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ inline_data: { mime_type: "image/png", data: image.toString("base64") } }, { text: prompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"], temperature: 0.2 },
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) { console.warn("[painter] gemini", res.status, (await res.text()).slice(0, 300)); return null; }
  const json = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { data: string }; inline_data?: { data: string } }[] } }[] };
  const part = json.candidates?.[0]?.content?.parts?.find((x) => x.inlineData || x.inline_data);
  const data = part?.inlineData?.data ?? part?.inline_data?.data;
  return data ? Buffer.from(data, "base64") : null;
}

async function openai(image: Buffer, prompt: string, model: string) {
  const form = new FormData();
  form.append("model", model);
  form.append("image", new Blob([new Uint8Array(image)], { type: "image/png" }), "crop.png");
  form.append("prompt", prompt);
  form.append("quality", "medium");
  form.append("output_format", "png");
  const res = await fetch("https://api.openai.com/v1/images/edits", {
    method: "POST", headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form, signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) { console.warn("[painter] openai", res.status, (await res.text()).slice(0, 300)); return null; }
  const json = (await res.json()) as { data?: { b64_json?: string }[] };
  const b64 = json.data?.[0]?.b64_json;
  return b64 ? Buffer.from(b64, "base64") : null;
}
