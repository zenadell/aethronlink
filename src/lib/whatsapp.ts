export function digits(e164: string) {
  return e164.replace(/\D/g, "");
}

export function waWeb(e164: string, text: string) {
  return `https://wa.me/${digits(e164)}?text=${encodeURIComponent(text)}`;
}

export function waScheme(e164: string, text: string) {
  return `whatsapp://send?phone=${digits(e164)}&text=${encodeURIComponent(text)}`;
}

/** Android intent: opens the WhatsApp app (or WA Business) and falls back to wa.me if missing. */
export function waIntent(e164: string, text: string) {
  const fallback = encodeURIComponent(waWeb(e164, text));
  return `intent://send?phone=${digits(e164)}&text=${encodeURIComponent(text)}#Intent;scheme=whatsapp;S.browser_fallback_url=${fallback};end`;
}
