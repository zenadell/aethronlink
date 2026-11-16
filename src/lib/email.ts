import "server-only";

/** Sends through Resend when RESEND_API_KEY is set; otherwise logs (local dev). */
export async function sendEmail({ to, subject, html, headers }: { to: string; subject: string; html: string; headers?: Record<string, string> }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((u) => /\/(reset|api\/auth\/verify|api\/email)/.test(u));
    console.log(`[email:dev] would send "${subject}" to ${to} (${html.length} bytes)${links.length ? `\n  links: ${links.join("\n         ")}` : ""}`);
    return { ok: true, dev: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "AethronLink <hello@aethronlink.com>", to, subject, html, ...(headers ? { headers } : {}) }),
    });
    if (!res.ok) console.warn(`[email] Resend ${res.status} for "${subject}"`);
    return { ok: res.ok, status: res.status };
  } catch (e) {
    console.warn("[email] send failed", e);
    return { ok: false };
  }
}
