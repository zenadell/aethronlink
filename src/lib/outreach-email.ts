/** The look of Outreach emails (personal, from Tim), shared by sending and previews. */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const link = (t: string) => t.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0a7d48;text-decoration:none;font-weight:600">$1</a>');

/** One paragraph of the personal email: a link-only line becomes a button; the closing name becomes a signature. */
function block(p: string, app: string, last: boolean) {
  const t = p.trim();
  const btn = t.match(/^([^\n:]{0,50}?):?\s*(https?:\/\/\S+)$/);
  if (btn && !/\s/.test(btn[2])) {
    const url = btn[2];
    const label = /signup|claim=/.test(url) ? (url.match(/claim=([a-z0-9-]+)/) ? `Claim knotfy.com/${url.match(/claim=([a-z0-9-]+)/)![1]}` : "Create my page") : /links\/new|dashboard/.test(url) ? "Finish my page" : (btn[1].trim() || "Open");
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 22px"><tr><td style="border-radius:999px;background:#0b1a12"><a href="${url}" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${esc(label)} &rarr;</a></td></tr></table>`;
  }
  if (last && /^(Tim|Ezinna)\b/.test(t)) {
    const [name, ...role] = t.split("\n");
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 0;border-top:1px solid #eeeeec;padding-top:18px;width:100%"><tr>
      <td style="width:44px;vertical-align:middle"><div style="width:40px;height:40px;border-radius:40px;background:#0b3d26;color:#ffffff;font-family:${FONT};font-size:16px;font-weight:600;line-height:40px;text-align:center">${esc(name.trim()[0] ?? "T")}</div></td>
      <td style="padding-left:12px;vertical-align:middle;font-family:${FONT}"><div style="font-size:15px;font-weight:600;color:#111">${esc(name.trim())}</div><div style="font-size:13px;color:#6b7280">${esc(role.join(" ").trim() || "Founder, Knotfy")} &middot; <a href="${app}" style="color:#0a7d48;text-decoration:none">knotfy.com</a></div></td>
    </tr></table>`;
  }
  return `<p style="margin:0 0 16px;font-family:${FONT};font-size:15.5px;line-height:1.65;color:#1d1d1f">${link(esc(t).replace(/\n/g, "<br>"))}</p>`;
}

/** A personal, well-set email: logo, a readable column, real buttons, a signature and a quiet footer. */
export function personal(parts: string[], cards: string, app: string, footnote: string) {
  // Text from the form arrives with "\r\n" line breaks: normalise them, or paragraphs, the button and the signature aren't found.
  const paras = parts.join("\n\n{cards}\n\n").replace(/\r\n?/g, "\n").split(/\n[ \t]*\n+/).map((x) => x.trim()).filter(Boolean);
  const body = paras.map((p, i) => p === "{cards}" ? cards : block(p, app, i === paras.length - 1)).join("");
  return `<div style="background:#f6f6f4;padding:24px 12px">
  <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="width:100%;max-width:560px;margin:0 auto;background:#ffffff;border-radius:20px;border:1px solid #ececea">
    <tr><td style="padding:26px 28px 6px"><a href="${app}" style="text-decoration:none"><img src="${app}/knotfy-mark.png" width="30" height="30" alt="Knotfy" style="display:block;border:0;border-radius:8px" /></a></td></tr>
    <tr><td style="padding:14px 28px 28px">${body}</td></tr>
  </table>
  <p style="max-width:560px;margin:14px auto 0;text-align:center;font-family:${FONT};font-size:12px;line-height:1.5;color:#9a9a96">${esc(footnote)}<br>Reply to this email any time. It comes straight to Tim.</p>
</div>`;
}

