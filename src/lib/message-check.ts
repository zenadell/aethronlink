/**
 * The "starting message" is typed into the BUYER's WhatsApp for them to send the seller, so it must be in
 * the buyer's voice ("Hi! I'm interested in your dresses"). Sellers often write their own intro instead
 * ("We sell nice wears"), which reads wrong. Shared by the editor (live warning) and the progress checks.
 */
const SELLER = /\b(we|we're|we are|our|ours|us)\b|\bwelcome\b|\bi (sell|deal in|make|offer|produce|supply)\b|\b(contact|call|dm|message|patroni[sz]e) (us|me)\b|\bshop with\b|\bwe sell\b/i;
const BUYER = /\bi'?m interested\b|\bi am interested\b|\bi (want|need|would like)\b|\bi'?d like\b|\bhow much\b|\bis (it|this|that) (still )?available\b|\bcan i (order|get|buy)\b|\bi saw your\b/i;

export function sellerVoice(message: string): boolean {
  const m = message.trim();
  return m.length > 0 && SELLER.test(m) && !BUYER.test(m);
}

export function suggestMessage(business: string, what = ""): string {
  const thing = what.trim() ? `your ${what.trim().toLowerCase()}` : "what you sell";
  return `Hi ${business}! I saw your page and I'm interested in ${thing}. Is it available?`;
}
