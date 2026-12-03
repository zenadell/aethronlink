import "server-only";
import * as z from "zod/v4";
import { db } from "../db";
import { askJSON, aiOn, aiQuota } from "../ai";
import { access, googleListed, tierName, price } from "../plans";
import { fmtMoney } from "../money";
import { getOverview } from "../stats";
import { creditBalance } from "../posters/credits";
import { CHANNEL_PRESETS } from "../channels";

/**
 * Knotfy Assistant for sellers. Two steps, like the admin assistant: the model picks read-only lookups
 * and (optionally) ONE action to propose; we run the lookups and the model answers from the real data.
 * Actions never run here: the seller confirms a card in the chat, then lib code that the dashboard
 * buttons already use does the work (same checks, same plan charges). Chatting itself is free.
 */

export const LOOKUPS = {
  numbers: "Revenue, buyer chats and sales for the last N days, compared with the period before",
  channels: "Each place they post (Instagram bio, WhatsApp Status, TikTok…) ranked by revenue and chats, last N days",
  links: "Their links: name, address, live or paused, channels",
  plan: "Their plan or trial, days left, AI actions left, poster credits left",
  sales: "Their most recent logged sales",
  page: "Their page right now: what's missing or unfinished, the next thing to do, and whether they asked for Google or Featured. Use for 'what should I do?', 'is my page ready?', setup and Google questions",
} as const;
type Lookup = keyof typeof LOOKUPS;

export const ACTIONS = {
  design_poster: "Design 3 Signature posters in the chat from a short brief (what it's for, price, old price). Uses photos the seller attached in this chat, or their profile photos. Costs 1 poster credit for all 3.",
  edit_poster: "Change the poster shown in this chat: words, colour (emerald, gold, rose, royal, sunset, violet, ocean, jade, sunrise, aurora, plum), layout, photo (needs a poster already in the chat). Costs 1 poster credit.",
  write_post: "Write a social post/caption with their tracked link for a channel. Costs 1 AI action.",
  create_channel: "Add a tracked link for a new place they post (Instagram bio, WhatsApp Status, TikTok, Facebook, X, flyer/QR, website, paid ads, or a custom name). Free.",
  log_sale: "Record a sale: amount, where it came from (a channel name or the buyer's ref code), optional customer name. Free.",
  pause_link: "Pause one of their links (buyers see a paused page). Free.",
  resume_link: "Switch a paused link back on. Free.",
  request_google: "Ask the Knotfy team to send their page to Google (Pro and Business). If the page isn't complete, Knotfy shows them each missing step and sends the request by itself when it's done. Free.",
  request_featured: "Ask to be featured at the top of the knotfy.com home page for 7 days (Pro and Business). If the page isn't complete, Knotfy shows each missing step first and sends it by itself. Free.",
  set_city: "Save their city on their page (value = the city as they said it, e.g. 'Lekki, Lagos'). Free.",
  set_category: "Save what they sell (value = a category name like 'bags', 'beauty', 'food', 'hair', or their own words). Free.",
  set_message: "Save the starting message buyers send when they tap Order on WhatsApp (value = written AS THE BUYER, e.g. 'Hi! I'd like to order from you'). Free.",
  write_description: "Write a short description of their business from their page and save it (brief = anything they want mentioned, or ''). Free.",
  set_delivery: "Save one delivery/payment detail (field = deliveryTime | deliveryAreas | paymentMethods | refundPolicy, value = their words). Free.",
  name_product: "Give one product a name and/or price (index = its number on their page, 1 = the first photo; value = name or ''; price = price or ''). Free.",
} as const;

/** Step-by-step walk-throughs the helper can start ("Show me step by step"). */
export const TOUR_CHOICES = { setup: "the whole page set-up, start to finish", logo: "adding a logo", photos: "adding product photos", products: "adding names and prices", bio: "writing the description", city: "adding their city", category: "choosing what they sell", promises: "delivery and payment details", social: "adding Instagram or TikTok", share: "putting their link in their bio", sale: "logging a sale", menu: "finding anything in the menu" } as const;
type TourChoice = keyof typeof TOUR_CHOICES;
const TourKey = z.enum([...(Object.keys(TOUR_CHOICES) as TourChoice[]), "none"]).describe("A step-by-step walk-through that would help them do it themselves (shows a 'Show me step by step' button), else 'none'");

/** Places the assistant can send a seller to with a "Take me there" button (opens the exact field). */
export const PLACES = {
  new_page: { label: "Create my page", href: "/dashboard/links/new" },
  home: { label: "Open my home page", href: "/dashboard" },
  my_page: { label: "See my page", href: "@mypage" },
  profile: { label: "Open my profile", href: "/dashboard/profile" },
  logo: { label: "Add my logo", href: "/dashboard/profile?guide=logo" },
  photos: { label: "Add product photos", href: "/dashboard/profile?guide=photos" },
  products: { label: "Add names and prices", href: "/dashboard/profile?guide=products" },
  bio: { label: "Write my description", href: "/dashboard/profile?guide=bio" },
  city: { label: "Add my city", href: "/dashboard/profile?guide=city" },
  category: { label: "Choose what I sell", href: "/dashboard/profile?guide=category" },
  social: { label: "Add my Instagram or TikTok", href: "/dashboard/profile?guide=social" },
  promises: { label: "Add delivery and payment", href: "/dashboard/profile?guide=promises" },
  message: { label: "Fix my starting message", href: "/dashboard/fix/message" },
  bio_link: { label: "Put my link in my bio", href: "/dashboard/bio-link" },
  promote: { label: "Open Promote", href: "/dashboard/promote" },
  sales: { label: "Open my sales", href: "/dashboard/sales" },
  studio: { label: "Open Studio", href: "/dashboard/studio" },
  plans: { label: "See plans", href: "/dashboard/billing" },
  settings: { label: "Open settings", href: "/dashboard/settings" },
  community: { label: "Join the Knotfy community", href: "/dashboard/community" },
  app: { label: "Put Knotfy on my home screen", href: "/dashboard/app" },
  reviews: { label: "Ask buyers for reviews", href: "/dashboard/profile?guide=reviews" },
} as const;
export type Place = keyof typeof PLACES;
const PlaceKey = z.enum([...(Object.keys(PLACES) as Place[]), "none"]).describe("Where a 'Take me there' button should open, when it helps them do what they asked; else 'none'");
export type ActionKind = keyof typeof ACTIONS;

const Action = z.object({
  kind: z.enum(Object.keys(ACTIONS) as [ActionKind, ...ActionKind[]]),
  summary: z.string().describe("One short line for the confirm button, e.g. 'Design 3 posters for the new Ankara bags, ₦25,000'"),
  brief: z.string().describe("design_poster/write_post: what it's about. edit_poster: the change wanted. Else ''"),
  price: z.string().describe("Price as the seller wrote it, or ''"),
  oldPrice: z.string().describe("Old price for a discount, or ''"),
  channel: z.string().describe("Channel name or key (e.g. 'Instagram bio', 'status'), or ''"),
  link: z.string().describe("Link address (slug) when they have several and named one, or ''"),
  amount: z.string().describe("log_sale amount, digits only, or ''"),
  customer: z.string().describe("log_sale customer name, or ''"),
  ref: z.string().describe("log_sale buyer ref code like IG-K7Q2, or ''"),
  lang: z.enum(["english", "pidgin"]).describe("Poster/post language; pidgin only if they asked or write in pidgin"),
  tone: z.enum(["friendly", "premium", "pidgin", "urgent"]).describe("Post tone"),
  value: z.string().describe("set_city/set_category/set_message/set_delivery/name_product: the value to save; else ''"),
  field: z.enum(["deliveryTime", "deliveryAreas", "paymentMethods", "refundPolicy", ""]).describe("set_delivery: which detail; else ''"),
  index: z.number().int().describe("name_product: the product's number on their page (1 = first photo); else 0"),
});
export type ProposedAction = z.infer<typeof Action>;

const Plan = z.object({
  lookups: z.array(z.object({ name: z.enum(Object.keys(LOOKUPS) as [Lookup, ...Lookup[]]), days: z.number().int().describe("1-365; 30 if not stated") })).describe("0-3 lookups needed to answer"),
  action: Action.nullable().describe("ONE thing to do for them if they asked for it (or clearly want it), else null"),
  reply: z.string().describe("If no lookups are needed: the full answer. Else ''"),
  go: PlaceKey,
  tour: TourKey,
});
const Answer = z.object({ reply: z.string().describe("Answer in plain, warm words, 1-5 short sentences (or numbered steps), citing exact facts. Use **bold** sparingly."), go: PlaceKey, tour: TourKey });

const naira = (k: number) => "\u20a6" + (k / 100).toLocaleString("en");
const MONTHLY_PRICE = { starter: price("starter", "monthly").amount, pro: price("pro", "monthly").amount, business: price("business", "monthly").amount };

/** Extra know-how for features that are switched on for this seller (added to the prompt only then). */
export const KNOWLEDGE_APP = `- Want an app / keep losing the dashboard: put Knotfy on the home screen (place app). iPhone: Safari > Share > Add to Home Screen > Add. Android: Chrome > ⋮ > Add to Home screen / Install app. Inside Instagram/TikTok: first tap ••• > Open in browser.`;
export const KNOWLEDGE_REVIEWS = `- Reviews: buyers rate the seller (stars + a few words) from knotfy.com/p/<name>/review; reviews show on the seller's page. To get reviews: Profile > "Reviews from your buyers" > "Ask a buyer on WhatsApp" after each sale (place reviews). Sellers can't delete reviews, only report fake or abusive ones.`;

export const KNOWLEDGE = `What Knotfy is: one link for sellers who sell through WhatsApp and social media, anywhere in the world.
- Their page: knotfy.com/<name> shows their logo, cover, products with prices, description, city, socials, delivery and payment details, and an "Order on WhatsApp" button. Buyers tap it and a chat opens with the seller. (Knotfy never replies to buyers; the seller chats with them.)
- Tracked links: each place they post gets its own link (e.g. knotfy.com/<name>/ig) so they see which post brought each chat; they log sales to see what made money.
- Studio (AI): writes posts and captions, and makes posters (when switched on for them).
- Google: Pro and Business pages show on Google. "Put me on Google" asks the Knotfy team to send the page to Google faster; the page must be complete first (logo, 3 photos, 2 products with name and price, a description, city, what they sell, one social). Knotfy walks them through what's missing and sends it by itself when it's done.
- Featured: Pro and Business can ask to be shown at the top of knotfy.com for 7 days (Promote page). Same complete-page rule.
- Explore: a directory buyers browse; Promote page.
- Plans: Starter ${naira(MONTHLY_PRICE.starter)}, Pro ${naira(MONTHLY_PRICE.pro)}, Business ${naira(MONTHLY_PRICE.business)} a month (Nigeria prices), with a free trial. Starter: 1 social link; Pro: 3 and Google; Business: all socials, Google with product pages. Upgrade on the Plans page.
- Community: Knotfy's WhatsApp channel and socials, on the Community page.
- Knotfy is NOT business registration and has nothing to do with CAC (Nigeria's Corporate Affairs Commission). "Securing your name" means claiming the link knotfy.com/<name> so nobody else on Knotfy can use it. CAC registration is separate and optional; Knotfy works the same either way. To register a business legally, sellers go to CAC (cac.gov.ng) or an accredited agent.
HOW TO (give these as short numbered steps, then offer the place):
- Add logo/cover: Profile, tap the round picture (logo) or the big banner (cover), pick a photo.
- Add products: Profile, tap "Add photo", pick the photo, then tap the photo to type its name and price, tap Save.
- Description: Profile, tap "Write it from my page" and Knotfy writes it; tap Save changes.
- Socials: Profile, type the Instagram or TikTok username, tap Save, then "Check it opens".
- Link in bio: copy knotfy.com/<name>, open Instagram > Edit profile > Links (or TikTok > Edit profile > Website / Bio), paste, save. The "Put my link in my bio" page shows each step.
- Starting message: what a buyer sends when they tap Order on WhatsApp; write it as the buyer ("Hi! I'd like to order…").
- Change plan or pay: Plans page.
- Can't find the dashboard: from their own page (knotfy.com/p/<name>) they can tap "My dashboard" at the top; or bookmark knotfy.com/dashboard.
Pages: /dashboard (home), /dashboard/profile, /dashboard/links, /dashboard/sales, /dashboard/studio, /dashboard/promote, /dashboard/billing (plans), /dashboard/settings, /dashboard/community.`;

type Ctx = { user: { id: string; name: string; businessName: string | null; currency: string; plan: string; planExpiresAt: Date | null; trialEndsAt: Date | null; suspendedAt: Date | null; tier: string | null } };

async function runLookup(c: Ctx, name: Lookup, days: number): Promise<string> {
  const u = c.user;
  const money = (k: number) => fmtMoney(k, u.currency);
  switch (name) {
    case "numbers": {
      const o = await getOverview(u.id, days);
      return `Last ${days} days: revenue ${money(o.totals.revenue)} (before: ${money(o.prev.revenue)}), buyer chats ${o.totals.handoffs} (before: ${o.prev.handoffs}), sales ${o.totals.sales} (before: ${o.prev.sales}).`;
    }
    case "channels": {
      const o = await getOverview(u.id, days);
      return `Channels, last ${days} days:\n` + (o.channels.slice(0, 10).map((r) => `- ${r.name} (/${r.slug}${r.key ? "/" + r.key : ""}): ${money(r.revenue)} from ${r.sales} sales, ${r.handoffs} chats`).join("\n") || "none yet");
    }
    case "links": {
      const ls = await db.link.findMany({ where: { userId: u.id }, include: { channels: true }, orderBy: { createdAt: "asc" } });
      return ls.map((l) => `- ${l.title}: knotfy.com/${l.slug} (${l.status}), channels: ${l.channels.map((c) => c.name).join(", ") || "none"}`).join("\n") || "No links yet.";
    }
    case "plan": {
      const a = access(u);
      const [q, cr] = await Promise.all([aiQuota(u), creditBalance(u)]);
      const plan = a.state === "pro" ? `${tierName(a.tier ?? u.tier)} plan${!a.paid || (a.tier && a.tier !== u.tier) ? " (given by the Knotfy team for a while; it goes back to their own plan after)" : ""}, ${a.daysLeft} days left` : a.state === "trial" ? `free trial (Pro features), ${a.daysLeft} days left` : a.state === "grace" ? "plan ended, grace days" : a.state === "expired" ? "plan ended, links paused" : a.state === "new" ? "no plan yet (trial starts with the first link)" : a.state;
      return `Plan: ${plan}. AI actions left this month: ${q.left} of ${q.limit}. Poster credits left: ${cr.left}.`;
    }
    case "page": {
      const link = await db.link.findFirst({ where: { userId: u.id }, orderBy: { createdAt: "asc" }, select: { id: true, slug: true, title: true, status: true } });
      if (!link) return "They have no page yet. First step: create it (place new_page). It takes about 2 minutes.";
      const { profileReadiness } = await import("../google-fast");
      const { pageProgress, PROGRESS } = await import("../page-progress");
      const full = await db.user.findUnique({ where: { id: u.id } });
      const [ready, prog, g, f] = await Promise.all([
        profileReadiness(link.id), pageProgress(link.id).catch(() => null),
        db.indexRequest.findFirst({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, select: { status: true } }),
        db.featuredRequest.findFirst({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, select: { status: true, endsAt: true } }),
      ]);
      const miss = ready.filter((r) => !r.done);
      const tips = (prog?.missing ?? []).map((k) => `${k} (${PROGRESS[k].cta})`);
      const gs = !full || !googleListed(full) ? "not on Google (Starter or trial; Pro and Business pages show on Google)" : !g ? "on Google automatically over 1-2 weeks; hasn't asked for the faster request" : g.status === "waiting" ? "asked for Google; waiting for their page to be complete, then it's sent by itself" : g.status === "pending" ? "in the Knotfy team's queue for Google (usually within a day)" : "sent to Google by the team; they can search their business name";
      return [
        `Page: ${link.title}, knotfy.com/${link.slug} (${link.status}).`,
        miss.length ? `Missing for a complete page (needed for Google and Featured): ${miss.map((m) => `${m.label} [place ${m.key}]`).join("; ")}.` : "The page is complete.",
        tips.length ? `Other next steps, most important first: ${tips.join(", ")}.` : "",
        `Google: ${gs}.`,
        f ? `Featured: ${f.status}${f.endsAt && f.status === "live" ? ` until ${f.endsAt.toDateString()}` : ""}.` : "Featured: never asked.",
      ].filter(Boolean).join("\n");
    }
    case "sales": {
      const ss = await db.sale.findMany({ where: { link: { userId: u.id } }, orderBy: { createdAt: "desc" }, take: 8, include: { channel: { select: { name: true } }, customer: { select: { name: true } } } });
      return ss.map((s) => `- ${s.createdAt.toDateString()}: ${money(s.amount)} via ${s.channel?.name ?? "direct link"}${s.customer?.name ? `, ${s.customer.name}` : ""}`).join("\n") || "No sales logged yet.";
    }
  }
}

export type Turn = { role: "user" | "assistant"; text: string };

export async function think(c: Ctx, message: string, history: Turn[], ctx: { photos: number; hasPoster: boolean; postersOn?: boolean; studioOn?: boolean; appOn?: boolean; reviewsOn?: boolean; path?: string; smart?: boolean }) {
  if (!aiOn()) return { reply: "The assistant isn't switched on yet. Everything is still in your dashboard menu.", action: null as ProposedAction | null, go: null as Place | null, tour: null as TourChoice | null };
  const u = c.user;
  const today = new Date().toDateString();
  const system = `You are the Knotfy helper inside ${u.businessName ?? u.name}'s Knotfy dashboard. Today is ${today}.
Many sellers have never used a dashboard and some find phones hard. Use very simple, everyday words, no tech words (say "page", "tap", "photo", never "URL", "field", "dashboard settings"). One small thing at a time; numbered steps when there's more than one. Be warm and patient, never make them feel slow. If they write in Pidgin, answer in simple Pidgin. When a place in the app would help, set "go": a green button that opens the exact spot appears under your reply by itself, so don't mention or name the button. For "what should I do", setup, "is my page ready" or Google/Featured questions, look up "page" first.
${KNOWLEDGE}${ctx.appOn ? `\n${KNOWLEDGE_APP}` : ""}${ctx.reviewsOn ? `\n${KNOWLEDGE_REVIEWS}` : ""}
You can look things up:\n${Object.entries(LOOKUPS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
You can propose ONE action, which the seller confirms before it runs:\n${Object.entries(ACTIONS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
Rules: only propose an action when they ask for it or clearly want it; fill only the fields you know (never invent prices, amounts or names). If something needed is missing (e.g. the amount for a sale), ask for it instead of proposing. When you propose, the reply says what will happen and what it costs. For anything you can't do, point them to the right dashboard page. Never claim something was done: actions run only after they confirm.
${ctx.studioOn === false ? "Posts and posters (design_poster, edit_poster, write_post) are not switched on for them: never propose these; say they're coming soon. " : ""}${ctx.path ? `They are on this dashboard page right now: ${ctx.path}. ` : ""}${ctx.smart ? `You can DO small things for them (they confirm first): set_city, set_category, set_message, write_description, set_delivery, name_product. When they ask to change one of these, propose it with the exact value. When they'd rather learn to do it themselves, or ask "how", set "tour" to the matching walk-through so they get a "Show me step by step" button. ` : "Never propose set_city, set_category, set_message, write_description, set_delivery or name_product; never set a tour. "}In this chat: ${ctx.photos} photo(s) attached${ctx.hasPoster ? "; a poster is showing (edit_poster can change it)" : ""}.${ctx.postersOn === false ? " Posters are COMING SOON: never propose design_poster or edit_poster; if asked, say poster design is coming soon." : ""}`;
  const convo = history.slice(-8).map((t) => `${t.role === "user" ? "Seller" : "Assistant"}: ${t.text}`).join("\n");
  const plan = await askJSON(Plan, system, `${convo}\nSeller: ${message}`, { effort: "low", maxTokens: 1500, name: "assistant-plan" });
  if (!plan) return { reply: "Sorry, I couldn't think that through just now. Try again in a moment.", action: null, go: null, tour: null };
  const smartOnly = ["set_city", "set_category", "set_message", "write_description", "set_delivery", "name_product"];
  const blocked = [...(ctx.studioOn === false ? ["design_poster", "edit_poster", "write_post"] : []), ...(ctx.smart ? [] : smartOnly)];
  const tourOf = (t: string | undefined) => (ctx.smart && t && t !== "none" ? (t as TourChoice) : null);
  const action = plan.action && !blocked.includes(plan.action.kind) && (plan.action.kind !== "edit_poster" || ctx.hasPoster) ? plan.action : null;
  const place = (g: string | undefined) => (g && g !== "none" ? (g as Place) : null);
  if (!plan.lookups.length) return { reply: plan.reply || (action ? action.summary : "How can I help?"), action, go: place(plan.go), tour: tourOf(plan.tour) };
  const data = await Promise.all(plan.lookups.slice(0, 3).map((l) => runLookup(c, l.name, Math.min(365, Math.max(1, l.days || 30)))));
  const ans = await askJSON(Answer, `${system}\nAnswer only from the data below. If it can't answer, say what's missing.`, `${convo}\nSeller: ${message}\n\nData:\n${data.join("\n\n")}${action ? `\n\nYou are also proposing: ${action.summary}` : ""}`, { effort: "low", maxTokens: 1200, name: "assistant-answer" });
  return { reply: ans?.reply ?? data.join("\n"), action, go: place(ans?.go) ?? place(plan.go), tour: tourOf(ans?.tour) ?? tourOf(plan.tour) };
}

/** Match a channel the seller named to one of their channels (name, key or preset). */
export function findChannel(links: { id: string; channels: { id: string; key: string; name: string }[] }[], name: string) {
  const q = name.trim().toLowerCase();
  if (!q) return null;
  for (const l of links) for (const c of l.channels) if (c.name.toLowerCase() === q || c.key === q) return { linkId: l.id, channelId: c.id };
  for (const l of links) for (const c of l.channels) if (c.name.toLowerCase().includes(q) || q.includes(c.name.toLowerCase().split(" ")[0])) return { linkId: l.id, channelId: c.id };
  return null;
}
export const presetFor = (name: string) => {
  const q = name.trim().toLowerCase();
  return CHANNEL_PRESETS.find((p) => p.key === q || p.name.toLowerCase() === q || p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase().split(" ")[0])) ?? null;
};
