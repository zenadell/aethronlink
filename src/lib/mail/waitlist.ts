import "server-only";
import { esc } from "./template";

/**
 * The waiting-list emails, in the launch page's look: near-black, the green Knotfy mark, a big
 * number, one serif accent and clear buttons. Inline styles and tables only (email clients).
 */
const app = () => (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman',serif";
const MONO = "'SF Mono',Menlo,Consolas,monospace";

const when = (at: string | null) => {
  if (!at) return null;
  const d = new Date(at);
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" })} · ${d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" }).toUpperCase()} WAT`;
};

const button = (label: string, url: string, primary = true) =>
  `<a href="${url}" style="display:inline-block;padding:15px 26px;border-radius:999px;font:600 15px ${SANS};text-decoration:none;${primary ? "background:#ffffff;color:#06140c" : "background:#1a2620;color:#ffffff;border:1px solid #2c3a33"}">${label}</a>`;

const eyebrow = (t: string) => `<div style="font:600 11px ${MONO};letter-spacing:3px;text-transform:uppercase;color:#7c8a83">${t}</div>`;

const block = (inner: string) =>
  `<tr><td style="padding:0 32px"><div style="height:1px;background:#1f2b25"></div></td></tr><tr><td style="padding:28px 32px">${inner}</td></tr>`;

function frame(o: { preheader: string; title: string; heroTop: string; hero: string; heroBottom?: string; blocks: string[]; footer: string }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:#030806" bgcolor="#030806">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;color:#030806">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#030806" style="background:#030806"><tr><td align="center" style="padding:28px 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
  <tr><td style="padding:0 8px 20px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td><img src="${app()}/knotfy-mark.png" width="28" height="28" alt="" style="display:block;border:0;border-radius:14px"></td>
      <td style="padding-left:9px;font:700 19px ${SANS};letter-spacing:-.6px;color:#ffffff">knotfy</td>
    </tr></table>
  </td></tr>
  <tr><td bgcolor="#0b120e" style="background:#0b120e;background-image:radial-gradient(ellipse at 50% 0%,#0f3a24 0%,#0b120e 62%);border:1px solid #1d2a23;border-radius:28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center" style="padding:44px 32px 34px;text-align:center">
        ${o.heroTop}
        ${o.hero}
        ${o.heroBottom ?? ""}
      </td></tr>
      ${o.blocks.map(block).join("")}
    </table>
  </td></tr>
  <tr><td style="padding:22px 18px 0;text-align:center;font:400 12px/1.6 ${SANS};color:#5e6b64">${o.footer}</td></tr>
</table>
</td></tr></table></body></html>`;
}

const FEATURES = [
  ["One link for everything", "Your profile, products, every social and a WhatsApp order button."],
  ["A page buyers trust", "Delivery, payment and refund terms up front. Fewer “are you real?” chats."],
  ["Know which post made the money", "Every chat and sale traced to the post that brought it."],
  ["Never lose buyers to a ban", "One tap moves every link you've shared to your backup number."],
];

function shareBlock(code: string) {
  const link = `${app()}/?w=${code}`;
  const msg = encodeURIComponent(`Something new for people who sell online is opening soon. Join the waitlist: ${link}`);
  return `${eyebrow("Move up the list")}
    <div style="margin-top:10px;font:400 15px/1.6 ${SANS};color:#c9d2cd">Every friend who joins with your link moves you closer to the front.</div>
    <div style="margin-top:14px;padding:13px 16px;border-radius:14px;background:#111a15;border:1px solid #23312a;font:500 14px ${MONO};color:#ffffff;word-break:break-all">${esc(link.replace(/^https?:\/\//, ""))}</div>
    <div style="margin-top:16px">${button("Share on WhatsApp", `https://wa.me/?text=${msg}`, false)}</div>`;
}

/** Right after joining: their place, the launch time, claim a name, move up, what's coming. */
export function waitlistJoinedEmail(p: { position: number; code: string; handle: string; launchAt: string | null }) {
  const opens = when(p.launchAt);
  const place = `#${String(p.position).padStart(3, "0")}`;
  return {
    subject: `You're in. Your place: ${place}`,
    html: frame({
      preheader: `You're ${place} on the Knotfy waiting list.${opens ? ` Doors open ${opens}.` : ""}`,
      title: "You're on the Knotfy waiting list",
      heroTop: eyebrow("The waiting list"),
      hero: `<div style="margin-top:14px;font:500 40px/1.05 ${SANS};letter-spacing:-1.6px;color:#ffffff">You&rsquo;re <span style="font:italic 400 46px ${SERIF};letter-spacing:-.5px;color:#7dffbf">in.</span></div>
        <div style="margin-top:22px;font:400 13px ${SANS};color:#8b9892">Your place</div>
        <div style="margin-top:2px;font:300 64px/1 ${SANS};letter-spacing:-3px;color:#ffffff">${place}</div>`,
      heroBottom: opens ? `<div style="margin-top:22px;display:inline-block;padding:8px 14px;border-radius:999px;background:#122019;border:1px solid #23362b;font:600 11px ${MONO};letter-spacing:2px;text-transform:uppercase;color:#b8f5d4">Doors open ${esc(opens)}</div>` : "",
      blocks: [
        p.handle
          ? `${eyebrow("Your name")}<div style="margin-top:10px;font:500 22px ${SANS};letter-spacing:-.5px;color:#ffffff">knotfy.com/<span style="color:#7dffbf">${esc(p.handle)}</span></div><div style="margin-top:6px;font:400 14px/1.6 ${SANS};color:#9aa6a0">Reserved for you. Nobody else can take it.</div>`
          : `${eyebrow("Claim your name")}<div style="margin-top:10px;font:400 15px/1.6 ${SANS};color:#c9d2cd">Names are claimed once, and kept forever. Reserve <b style="color:#ffffff">knotfy.com/yourname</b> before the doors open.</div><div style="margin-top:16px">${button("Reserve my name", `${app()}/?me=${p.code}`)}</div>`,
        shareBlock(p.code),
        `${eyebrow("What opens on launch day")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">${FEATURES.map(([t, b]) => `<tr><td valign="top" style="width:26px;padding:8px 0"><div style="width:18px;height:18px;border-radius:9px;background:#0f3a24;color:#5cf0a6;font:700 11px/18px ${SANS};text-align:center">&#10003;</div></td><td style="padding:8px 0;font:400 14.5px/1.55 ${SANS};color:#9aa6a0"><b style="color:#ffffff;font-weight:600">${t}.</b> ${b}</td></tr>`).join("")}</table>`,
      ],
      footer: `You joined the waiting list at knotfy.com. We'll send one more email when the doors open.<br>© ${new Date().getFullYear()} Knotfy · For everyone who sells online`,
    }),
  };
}

/** After reserving a name. */
export function waitlistNameEmail(p: { position: number; code: string; handle: string; launchAt: string | null }) {
  const opens = when(p.launchAt);
  return {
    subject: `knotfy.com/${p.handle} is yours`,
    html: frame({
      preheader: `Your name is reserved. Nobody else can take it.`,
      title: "Your name is reserved",
      heroTop: eyebrow("Reserved for you"),
      hero: `<div style="margin-top:16px;font:500 34px/1.15 ${SANS};letter-spacing:-1.2px;color:#ffffff;word-break:break-all">knotfy.com/<span style="font:italic 400 38px ${SERIF};color:#7dffbf">${esc(p.handle)}</span></div>
        <div style="margin-top:14px;font:400 15px/1.6 ${SANS};color:#9aa6a0">Claimed once, kept forever. On launch day, sign up with this email and it&rsquo;s waiting for you.</div>`,
      heroBottom: opens ? `<div style="margin-top:22px;display:inline-block;padding:8px 14px;border-radius:999px;background:#122019;border:1px solid #23362b;font:600 11px ${MONO};letter-spacing:2px;text-transform:uppercase;color:#b8f5d4">Doors open ${esc(opens)}</div>` : "",
      blocks: [shareBlock(p.code)],
      footer: `You're #${p.position} on the Knotfy waiting list.<br>© ${new Date().getFullYear()} Knotfy · For everyone who sells online`,
    }),
  };
}

/** A few hours before launch. */
export function waitlistReminderEmail(p: { position: number; code: string; handle: string; launchAt: string | null }) {
  const opens = when(p.launchAt);
  const hrs = p.launchAt ? Math.max(1, Math.round((new Date(p.launchAt).getTime() - Date.now()) / 36e5)) : null;
  return {
    subject: hrs ? `${hrs} hours to go` : "The doors open soon",
    html: frame({
      preheader: `Knotfy opens${opens ? ` ${opens}` : " soon"}. You're #${p.position} on the list.`,
      title: "Hours to go",
      heroTop: eyebrow("Almost time"),
      hero: `<div style="margin-top:14px;font:500 40px/1.05 ${SANS};letter-spacing:-1.6px;color:#ffffff">${hrs ? `${hrs} hours` : "Hours"} to <span style="font:italic 400 46px ${SERIF};color:#7dffbf">go.</span></div>
        <div style="margin-top:14px;font:400 15px/1.6 ${SANS};color:#9aa6a0">The doors open soon, and you're one of the first through them. Keep an eye on your inbox: your invite arrives the moment we're live.</div>`,
      heroBottom: opens ? `<div style="margin-top:22px;display:inline-block;padding:8px 14px;border-radius:999px;background:#122019;border:1px solid #23362b;font:600 11px ${MONO};letter-spacing:2px;text-transform:uppercase;color:#b8f5d4">Doors open ${esc(opens)}</div>` : "",
      blocks: [
        p.handle
          ? `${eyebrow("Your name")}<div style="margin-top:10px;font:500 22px ${SANS};letter-spacing:-.5px;color:#ffffff">knotfy.com/<span style="color:#7dffbf">${esc(p.handle)}</span></div><div style="margin-top:6px;font:400 14px/1.6 ${SANS};color:#9aa6a0">Still yours. It'll be waiting when you sign up.</div>`
          : `${eyebrow("Last chance")}<div style="margin-top:10px;font:400 15px/1.6 ${SANS};color:#c9d2cd">After launch, names go to whoever takes them first. Reserve <b style="color:#ffffff">knotfy.com/yourname</b> now.</div><div style="margin-top:16px">${button("Reserve my name", `${app()}/?me=${p.code}`)}</div>`,
        shareBlock(p.code),
      ],
      footer: `You're #${p.position} on the Knotfy waiting list.<br>© ${new Date().getFullYear()} Knotfy · For everyone who sells online`,
    }),
  };
}

/** Launch day. */
export function waitlistLiveEmail(p: { email: string; handle: string }) {
  const url = `${app()}/signup${p.handle ? `?claim=${p.handle}` : ""}`;
  return {
    subject: "The doors are open",
    html: frame({
      preheader: "Knotfy is live. Your spot is ready.",
      title: "Knotfy is open",
      heroTop: eyebrow("Knotfy is live"),
      hero: `<div style="margin-top:14px;font:500 40px/1.05 ${SANS};letter-spacing:-1.6px;color:#ffffff">The doors are <span style="font:italic 400 46px ${SERIF};color:#7dffbf">open.</span></div>
        <div style="margin-top:14px;font:400 15px/1.6 ${SANS};color:#9aa6a0">Thank you for waiting. Your spot is ready${p.handle ? `, and <b style="color:#ffffff">knotfy.com/${esc(p.handle)}</b> is still yours` : ""}.</div>
        <div style="margin-top:24px">${button(p.handle ? "Claim my name" : "Open my account", url)}</div>`,
      blocks: [`<div style="font:400 14px/1.6 ${SANS};color:#9aa6a0">Sign up with <b style="color:#ffffff">${esc(p.email)}</b> so we know it's you.</div>`],
      footer: `© ${new Date().getFullYear()} Knotfy · For everyone who sells online`,
    }),
  };
}

/** Private early access for a tester. */
export function testerInviteEmail(email: string) {
  return {
    subject: "You're invited in before anyone else",
    html: frame({
      preheader: "Private early access to Knotfy, just for you.",
      title: "Private early access",
      heroTop: eyebrow("Private early access"),
      hero: `<div style="margin-top:14px;font:500 38px/1.08 ${SANS};letter-spacing:-1.5px;color:#ffffff">You&rsquo;re in <span style="font:italic 400 44px ${SERIF};color:#7dffbf">early.</span></div>
        <div style="margin-top:14px;font:400 15px/1.6 ${SANS};color:#9aa6a0">You've been given access to Knotfy before it opens to everyone.</div>
        <div style="margin-top:24px">${button("Create my account", `${app()}/signup`)}</div>`,
      blocks: [`<div style="font:400 14px/1.6 ${SANS};color:#9aa6a0">This invite only works for <b style="color:#ffffff">${esc(email)}</b>. Create your account (or continue with Google) using exactly this email. Please keep it to yourself until launch.</div>`],
      footer: `© ${new Date().getFullYear()} Knotfy`,
    }),
  };
}
