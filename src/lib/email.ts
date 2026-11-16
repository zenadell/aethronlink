import "server-only";

/** Sends through Resend when RESEND_API_KEY is set; otherwise logs (local dev). */
export async function sendEmail({ to, subject, html }: { to: string; subject: string; html: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email:dev] would send "${subject}" to ${to} (${html.length} bytes)`);
    return { ok: true, dev: true };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "AethronLink <reports@aethronlink.com>", to, subject, html }),
  });
  return { ok: res.ok, status: res.status };
}
