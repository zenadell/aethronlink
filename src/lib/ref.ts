import { customAlphabet } from "nanoid";

// No 0/O/1/I/L to avoid misreads when a seller types it back.
const code = customAlphabet("23456789ABCDEFGHJKMNPQRSTUVWXYZ", 4);

export function newRef(prefix: string) {
  return `${prefix}-${code()}`;
}

/** Extract a ref like "IG-K7Q2" from anything a seller pastes (a whole chat message is fine). */
export function extractRef(text: string): string | null {
  const m = text.toUpperCase().match(/\b([A-Z0-9]{1,6}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4})\b/);
  return m ? m[1] : null;
}

/** Adds the tag to the buyer's first message, in words the seller understands: "(from Instagram bio · ref IG-K7Q2)". */
export function stampMessage(message: string, ref: string, source?: string | null) {
  const base = message.trim();
  const tag = source ? `(from ${source} · ref ${ref})` : `(ref ${ref})`;
  return base ? `${base}\n\n${tag}` : `Hi! ${tag}`;
}
