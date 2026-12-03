import type { Season } from "@/components/liquid-light";

/**
 * Which seasonal touch shows in Knotfy's dark cards (Admin → Features → "Seasonal touches").
 * Christmas: 1–26 December. New Year: 27 December – 6 January. Lagos time.
 */
export function seasonFor(d = new Date()): Season {
  const t = new Date(d.toLocaleString("en-US", { timeZone: "Africa/Lagos" }));
  const m = t.getMonth() + 1, day = t.getDate();
  if (m === 12 && day <= 26) return "christmas";
  if ((m === 12 && day >= 27) || (m === 1 && day <= 6)) return "newyear";
  return null;
}
