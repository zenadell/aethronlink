import "server-only";
import { esc, renderEmail } from "./template";

/**
 * The waiting-list emails, in Knotfy's standard email design (the same layout as every other
 * Knotfy email): welcome, name reserved, "hours to go", "the doors are open", tester invite.
 */
const app = () => (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");

const when = (at: string | null) => {
  if (!at) return null;
  const d = new Date(at);
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" })}, ${d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" }).toUpperCase()} (Lagos time)`;
};
const shareUrl = (code: string) => `${app()}/?w=${code}`;
const whatsapp = (code: string) => `https://wa.me/?text=${encodeURIComponent(`Something new for people who sell online is opening soon. Join the waitlist: ${shareUrl(code)}`)}`;
const shareLine = (code: string) => `Share early access with a friend:<br><a href="${shareUrl(code)}" style="color:#0a9f5c;font-weight:600;text-decoration:none">${esc(shareUrl(code).replace(/^https?:\/\//, ""))}</a>`;

const FEATURES = [
  { title: "One link for everything.", body: "Your profile, products, every social and a WhatsApp order button." },
  { title: "A page buyers trust.", body: "Delivery, payment and refund terms up front. Fewer “are you real?” chats." },
  { title: "Know which post made the money.", body: "Every chat and sale traced to the post that brought it." },
  { title: "Never lose buyers to a ban.", body: "One tap moves every link you've shared to your backup number." },
];

/** 1 · Right after joining. */
export function waitlistJoinedEmail(p: { position: number; code: string; handle: string; launchAt: string | null }) {
  const opens = when(p.launchAt);
  return {
    subject: "You're on the Knotfy waiting list",
    html: renderEmail({
      preheader: `You're on the Knotfy waiting list.${opens ? ` Doors open ${opens}.` : ""}`,
      heading: "You're on the list",
      blocks: [
        { type: "p", html: "Thanks for joining the Knotfy waiting list. We'll email you the moment the doors open." },
        ...(opens ? [{ type: "rows" as const, items: [{ label: "Doors open", value: opens }] }] : []),
        p.handle
          ? { type: "p" as const, html: `Your name <b>knotfy.com/${esc(p.handle)}</b> is reserved for you. Nobody else can take it.` }
          : { type: "p" as const, html: "Names are claimed once, and kept forever. Reserve <b>knotfy.com/yourname</b> before the doors open." },
        { type: "p", html: shareLine(p.code) },
        { type: "list", items: FEATURES },
      ],
      cta: p.handle ? { label: "Share on WhatsApp", url: whatsapp(p.code) } : { label: "Reserve my name", url: `${app()}/?me=${p.code}` },
      secondary: p.handle ? undefined : { label: "Share my link on WhatsApp", url: whatsapp(p.code) },
      footnote: "You joined the waiting list at knotfy.com.",
    }),
  };
}

/** After reserving a name. */
export function waitlistNameEmail(p: { position: number; code: string; handle: string; launchAt: string | null }) {
  const opens = when(p.launchAt);
  return {
    subject: `knotfy.com/${p.handle} is yours`,
    html: renderEmail({
      preheader: "Your name is reserved. Nobody else can take it.",
      heading: "Your name is reserved",
      blocks: [
        { type: "big", label: "Reserved for you", value: `knotfy.com/${p.handle}` },
        { type: "p", html: "Claimed once, kept forever. On launch day, sign up with this email and it's waiting for you." },
        ...(opens ? [{ type: "rows" as const, items: [{ label: "Doors open", value: opens }] }] : []),
        { type: "p", html: shareLine(p.code) },
      ],
      cta: { label: "Share on WhatsApp", url: whatsapp(p.code) },
      footnote: "You joined the waiting list at knotfy.com.",
    }),
  };
}

/** 2 · A few hours before launch. */
export function waitlistReminderEmail(p: { position: number; code: string; handle: string; launchAt: string | null }) {
  const opens = when(p.launchAt);
  const hrs = p.launchAt ? Math.max(1, Math.round((new Date(p.launchAt).getTime() - Date.now()) / 36e5)) : null;
  return {
    subject: hrs ? `${hrs} hours to go` : "The doors open soon",
    html: renderEmail({
      preheader: `Knotfy opens${opens ? ` ${opens}` : " soon"}. You're on the waiting list.`,
      heading: hrs ? `${hrs} hours to go` : "Almost time",
      blocks: [
        { type: "p", html: "The doors open soon, and you're one of the first through them. Keep an eye on your inbox: your invite arrives the moment we're live." },
        ...(opens ? [{ type: "rows" as const, items: [{ label: "Doors open", value: opens }] }] : []),
        p.handle
          ? { type: "p" as const, html: `<b>knotfy.com/${esc(p.handle)}</b> is still yours. It'll be waiting when you sign up.` }
          : { type: "note" as const, html: "<b>Last chance:</b> after launch, names go to whoever takes them first. Reserve yours now." },
      ],
      cta: p.handle ? { label: "Share on WhatsApp", url: whatsapp(p.code) } : { label: "Reserve my name", url: `${app()}/?me=${p.code}` },
      footnote: "You joined the waiting list at knotfy.com.",
    }),
  };
}

/** 3 · The doors are open. */
export function waitlistLiveEmail(p: { email: string; handle: string }) {
  return {
    subject: "The doors are open",
    html: renderEmail({
      preheader: "Knotfy is live. Your spot is ready.",
      heading: "The doors are open",
      blocks: [
        { type: "p", html: `Thank you for waiting. Knotfy is live, and your spot is ready${p.handle ? `. <b>knotfy.com/${esc(p.handle)}</b> is still yours` : ""}.` },
        ...(p.handle ? [{ type: "big" as const, label: "Your name", value: `knotfy.com/${p.handle}` }] : []),
        { type: "steps", items: [
          { title: "Create your account", body: `Sign up with <b>${esc(p.email)}</b> so we know it's you.` },
          { title: p.handle ? "Your name is filled in" : "Pick your name", body: p.handle ? "Your reserved link is ready to go." : "Choose knotfy.com/yourname." },
          { title: "Share your link", body: "Put it in every bio and Status." },
        ] },
      ],
      cta: { label: p.handle ? "Claim my name" : "Open my account", url: `${app()}/signup${p.handle ? `?claim=${p.handle}` : ""}` },
    }),
  };
}

/** Private early access for a tester. */
export function testerInviteEmail(email: string) {
  return {
    subject: "You're invited in before anyone else",
    html: renderEmail({
      preheader: "Private early access to Knotfy, just for you.",
      heading: "You're in early",
      blocks: [
        { type: "p", html: "You've been given private access to Knotfy before it opens to everyone." },
        { type: "note", html: `This invite only works for <b>${esc(email)}</b>. Create your account (or continue with Google) using exactly this email. Please keep it to yourself until launch.` },
      ],
      cta: { label: "Create my account", url: `${app()}/signup` },
    }),
  };
}

/** After launch: still no account. */
export function waitlistSignupNudgeEmail(p: { email: string; handle: string; n: number }) {
  const last = p.n >= 3;
  return {
    subject: p.handle ? (last ? `Last call for knotfy.com/${p.handle}` : `knotfy.com/${p.handle} is waiting for you`) : last ? "Your spot on Knotfy is still open" : "Knotfy is open. Your spot is ready",
    html: renderEmail({
      preheader: p.handle ? "Your reserved name is ready. It takes two minutes to set up." : "Set up your Knotfy page in two minutes.",
      heading: p.handle ? "Your name is still waiting" : "Your spot is ready",
      blocks: [
        { type: "p", html: p.handle ? `Knotfy is open and <b>knotfy.com/${esc(p.handle)}</b> is still held for you. Create your account and it's yours to use.` : "Knotfy is open. Create your account and pick your name before someone else does." },
        ...(p.handle ? [{ type: "big" as const, label: "Reserved for you", value: `knotfy.com/${p.handle}` }] : []),
        { type: "steps", items: [
          { title: "Create your account", body: `Use <b>${esc(p.email)}</b>, or continue with Google.` },
          { title: "Add your products", body: "Photos, prices and your WhatsApp number." },
          { title: "Share your link", body: "One link with your products, every social and a WhatsApp order button." },
        ] },
        ...(last && p.handle ? [{ type: "note" as const, html: "This is our last reminder. Names that stay unclaimed may be released to other sellers." }] : []),
      ],
      cta: { label: p.handle ? "Claim my name" : "Create my account", url: `${app()}/signup${p.handle ? `?claim=${p.handle}` : ""}` },
      footnote: "You joined the waiting list at knotfy.com.",
    }),
  };
}

/** After launch: has an account but no page yet. */
export function waitlistPageNudgeEmail(p: { handle: string; n: number }) {
  return {
    subject: p.n >= 3 ? "Your Knotfy page is one step away" : "Finish your Knotfy page",
    html: renderEmail({
      preheader: "You're signed up. Your page takes two minutes to finish.",
      heading: "Your page is almost there",
      blocks: [
        { type: "p", html: `You're signed up. Create your page${p.handle ? ` at <b>knotfy.com/${esc(p.handle)}</b>` : ""} so buyers can see your products, your socials and order on WhatsApp.` },
        { type: "steps", items: [
          { title: "Add your WhatsApp number", body: "Where orders come in." },
          { title: "Add a few products", body: "A photo and a price is enough to start." },
          { title: "Put the link in your bio", body: "Instagram, TikTok, WhatsApp Status, everywhere." },
        ] },
      ],
      cta: { label: "Create my page", url: `${app()}/dashboard/links/new` },
      footnote: "You joined the waiting list at knotfy.com.",
    }),
  };
}
