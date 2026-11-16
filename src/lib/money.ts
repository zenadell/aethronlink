const SYMBOL: Record<string, string> = { NGN: "₦", USD: "$", GHS: "GH₵", KES: "KSh", ZAR: "R", GBP: "£", EUR: "€", INR: "₹" };

export function fmtMoney(minor: number, currency: string, compact = false) {
  const v = minor / 100;
  const sym = SYMBOL[currency] ?? currency + " ";
  if (compact && Math.abs(v) >= 1000) {
    const n = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(v);
    return sym + n;
  }
  return sym + new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(v);
}

export const CURRENCIES = Object.keys(SYMBOL);
