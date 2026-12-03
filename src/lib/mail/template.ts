/** One clean, modern email layout used by every Knotfy email. Inline styles only (email clients). */
export const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);

export type EmailBlock =
  | { type: "p"; html: string }
  | { type: "steps"; items: { title: string; body: string }[] }
  | { type: "rows"; items: { label: string; value: string; mono?: boolean }[] }
  | { type: "note"; html: string }
  | { type: "big"; label: string; value: string }
  | { type: "list"; items: { title: string; body: string }[] }
  | { type: "image"; src: string; alt: string };

export type EmailContent = {
  preheader: string;
  heading: string;
  blocks: EmailBlock[];
  cta?: { label: string; url: string };
  secondary?: { label: string; url: string };
  footnote?: string;
  unsubscribeUrl?: string;
  /** Personal emails: a signature from a real person under the message. */
  signoff?: { name: string; title: string };
};

const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function block(b: EmailBlock) {
  switch (b.type) {
    case "p":
      return `<p style="margin:16px 0 0;font-size:15.5px;line-height:1.6;color:#424245">${b.html}</p>`;
    case "note":
      return `<div style="margin:20px 0 0;padding:14px 16px;border-radius:14px;background:#f5f5f7;font-size:13.5px;line-height:1.55;color:#6e6e73">${b.html}</div>`;
    case "big":
      return `<div style="margin:22px 0 0;padding:20px;border-radius:18px;background:#e6f6ee;text-align:center"><div style="font-size:13px;color:#067a46;font-weight:600">${esc(b.label)}</div><div style="margin-top:4px;font-size:32px;font-weight:700;letter-spacing:-1px;color:#1d1d1f">${esc(b.value)}</div></div>`;
    case "rows":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 0;border-collapse:separate;border:1px solid #ececf0;border-radius:14px">${b.items
        .map((r, i) => `<tr><td style="padding:12px 14px;font-size:13px;color:#6e6e73;${i ? "border-top:1px solid #ececf0;" : ""}">${esc(r.label)}</td><td style="padding:12px 14px;font-size:13.5px;color:#1d1d1f;text-align:right;${r.mono ? "font-family:Menlo,Consolas,monospace;font-size:12.5px;" : "font-weight:600;"}${i ? "border-top:1px solid #ececf0;" : ""}">${esc(r.value)}</td></tr>`)
        .join("")}</table>`;
    case "list":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0">${b.items
        .map((s) => `<tr><td valign="top" style="width:26px;padding:0 0 12px"><div style="width:18px;height:18px;margin-top:2px;border-radius:9px;background:#e3f9ee;color:#05663a;font-size:11px;font-weight:700;line-height:18px;text-align:center">&#10003;</div></td><td style="padding:0 0 12px;font-size:15px;line-height:1.55;color:#424245"><b style="color:#1d1d1f">${esc(s.title)}</b> ${s.body}</td></tr>`)
        .join("")}</table>`;
    case "image":
      return `<img src="${esc(b.src)}" alt="${esc(b.alt)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;margin:22px 0 0;border-radius:16px;border:1px solid #ececf0" />`;
    case "steps":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 0">${b.items
        .map((s, i) => `<tr><td valign="top" style="width:34px;padding:0 0 16px"><div style="width:26px;height:26px;border-radius:13px;background:#0a9f5c;color:#fff;font-size:13px;font-weight:700;line-height:26px;text-align:center">${i + 1}</div></td><td style="padding:2px 0 16px"><div style="font-size:15px;font-weight:600;color:#1d1d1f">${esc(s.title)}</div><div style="margin-top:2px;font-size:14px;line-height:1.5;color:#6e6e73">${s.body}</div></td></tr>`)
        .join("")}</table>`;
  }
}

export function renderEmail(c: EmailContent) {
  const app = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(c.heading || c.preheader)}</title></head>
<body style="margin:0;padding:0;background:#f5f5f7;font-family:${font};-webkit-font-smoothing:antialiased">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.preheader)}&#8199;&#65279;&#847;</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7"><tr><td align="center" style="padding:36px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px">
  <tr><td style="padding:0 6px 18px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="width:30px;height:30px"><img src="${app}/knotfy-mark.png" width="30" height="30" alt="Knotfy" style="display:block;width:30px;height:30px;border:0"></td>
      <td style="padding-left:8px;font-size:20px;font-weight:700;letter-spacing:-.8px;color:#06140c">knotfy</td>
    </tr></table>
  </td></tr>
  <tr><td style="background:#ffffff;border-radius:24px;padding:34px 30px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 12px 40px -18px rgba(0,0,0,.18)">
    ${c.heading ? `<h1 style="margin:0;font-size:25px;line-height:1.2;letter-spacing:-.6px;color:#1d1d1f;font-weight:700">${esc(c.heading)}</h1>` : ""}
    ${c.blocks.map(block).join("")}
    ${c.cta ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px"><tr><td align="center" style="border-radius:999px;background:#1d1d1f"><a href="${c.cta.url}" style="display:block;padding:15px 22px;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px">${esc(c.cta.label)}</a></td></tr></table>` : ""}
    ${c.secondary ? `<p style="margin:14px 0 0;text-align:center;font-size:13.5px"><a href="${c.secondary.url}" style="color:#0a9f5c;text-decoration:none;font-weight:600">${esc(c.secondary.label)}</a></p>` : ""}
    ${c.signoff ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:30px;border-top:1px solid #ececf0;padding-top:20px;width:100%"><tr><td style="width:46px;padding-top:20px" valign="top"><div style="width:38px;height:38px;border-radius:19px;background:#00b25e;color:#fff;font-weight:700;font-size:16px;line-height:38px;text-align:center">${esc(c.signoff.name.charAt(0).toUpperCase())}</div></td><td style="padding-top:20px"><div style="font-size:15px;font-weight:600;color:#1d1d1f">${esc(c.signoff.name)}</div><div style="font-size:13px;color:#6e6e73">${esc(c.signoff.title)}</div></td></tr></table>` : ""}
  </td></tr>
  <tr><td style="padding:20px 10px 0;text-align:center;font-size:12px;line-height:1.6;color:#a1a1a6">
    ${c.footnote ? `${c.footnote}<br>` : ""}
    Knotfy · WhatsApp links that show which post made you money · <a href="${app}" style="color:#a1a1a6">${esc(app.replace(/^https?:\/\//, ""))}</a><br>
    Not affiliated with WhatsApp or Meta.${c.unsubscribeUrl ? ` · <a href="${c.unsubscribeUrl}" style="color:#a1a1a6">Unsubscribe from tips</a>` : ""}
  </td></tr>
</table></td></tr></table></body></html>`;
}
