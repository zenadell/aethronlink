import "server-only";

/** Sends through Resend when RESEND_API_KEY is set; otherwise logs (local dev). */
export async function sendEmail({ to, subject, html, headers, fromName, replyTo }: { to: string; subject: string; html: string; headers?: Record<string, string>; fromName?: string; replyTo?: string }) {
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
      body: JSON.stringify({ from: fromHeader(fromName), to, subject, html, ...(headers ? { headers } : {}), ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (res.ok) return { ok: true, status: res.status };
    // Resend explains refusals (e.g. "The knotfy.com domain is not verified"): keep it, so admin can see why.
    const body = await res.text().catch(() => "");
    let reason = body.slice(0, 300);
    try { reason = (JSON.parse(body) as { message?: string }).message ?? reason; } catch {}
    console.warn(`[email] Resend ${res.status} for "${subject}": ${reason}`);
    return { ok: false, status: res.status, reason };
  } catch (e) {
    console.warn("[email] send failed", e);
    return { ok: false, status: 0, reason: e instanceof Error ? e.message : "Couldn't reach the email provider" };
  }
}

/** "Knotfy <hello@knotfy.com>" by default; a person's name in front for personal emails ("Tim from Knotfy <hello@…>"). */
export function fromHeader(name?: string) {
  const base = process.env.EMAIL_FROM ?? "Knotfy <hello@knotfy.com>";
  if (!name) return base;
  const addr = base.match(/<([^>]+)>/)?.[1] ?? base;
  return `${name.replace(/[<>"]/g, "")} <${addr}>`;
}
