import { SupportedAspectRatio, TextCasing } from "./types";

const ASPECT_RATIOS: { label: SupportedAspectRatio; ratio: number }[] = [
  { label: "1:1", ratio: 1 / 1 },
  { label: "2:3", ratio: 2 / 3 },
  { label: "3:2", ratio: 3 / 2 },
  { label: "3:4", ratio: 3 / 4 },
  { label: "4:3", ratio: 4 / 3 },
  { label: "4:5", ratio: 4 / 5 },
  { label: "5:4", ratio: 5 / 4 },
  { label: "9:16", ratio: 9 / 16 },
  { label: "16:9", ratio: 16 / 9 },
];

/**
 * Deterministically snaps arbitrary image dimensions (width x height)
 * to the closest supported Gemini Nano Banana aspect ratio so the edited
 * poster never suffers from unexpected cropping or stretching.
 */
export function snapToSupportedAspectRatio(
  width: number,
  height: number
): SupportedAspectRatio {
  if (!width || !height || width <= 0 || height <= 0) {
    return "4:5";
  }
  const actual = width / height;
  let best = ASPECT_RATIOS[0];
  let minDiff = Math.abs(actual - best.ratio);

  for (const candidate of ASPECT_RATIOS) {
    const diff = Math.abs(actual - candidate.ratio);
    if (diff < minDiff) {
      minDiff = diff;
      best = candidate;
    }
  }
  return best.label;
}

/**
 * Enforces the template slot's casing rule deterministically before
 * the text ever reaches the image editing model.
 */
export function applySlotCasing(text: string, casing: TextCasing): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  switch (casing) {
    case "UPPERCASE":
      return trimmed.toUpperCase();
    case "lowercase":
      return trimmed.toLowerCase();
    case "Title Case":
      return trimmed
        .toLowerCase()
        .replace(/\b\w/g, (char) => char.toUpperCase());
    case "Sentence case":
      return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    case "preserve":
    default:
      return trimmed;
  }
}
