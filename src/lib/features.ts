import "server-only";
import { db } from "./db";

/**
 * Feature switches the founder controls from admin. When a feature is off, sellers see "coming soon"
 * and its actions refuse; admins can still use it, to test before switching it on.
 */
export const FEATURES = {
  assistant: { name: "AI assistant & Studio", desc: "The AI that writes posts, captions and Status, and the Studio tab.", default: true, routes: ["/dashboard/studio"] },
  posters: { name: "Poster maker", desc: "Signature posters and AI redesigns for sellers.", default: true, routes: [] },
  pageDesign: { name: "Page design", desc: "Themes, fonts, buttons, announcement and sections on the seller's page.", default: true, routes: [] },
  promote: { name: "Promote", desc: "Explore listing requests, Boost ads and Top of Explore in the seller dashboard.", default: true, routes: ["/dashboard/promote"] },
  explore: { name: "Explore directory", desc: "The public directory of sellers at knotfy.com/explore.", default: true, routes: [] },
  customers: { name: "Customer book", desc: "The Customers tab built from logged sales.", default: true, routes: ["/dashboard/customers"] },
  report: { name: "Weekly report", desc: "The Weekly report tab and the Monday money email.", default: true, routes: ["/dashboard/report"] },
  referrals: { name: "Refer & earn", desc: "Referral links, invite posters and payouts.", default: true, routes: ["/dashboard/referrals"] },
  promos: { name: "Offer pop-ups", desc: "Knotfy's own offer pop-ups on the website and dashboard.", default: true, routes: [] },
  wideProfile: { name: "Seller pages: laptop design", desc: "A wide two-column design of seller pages on laptops and large screens (phones unchanged).", default: true, routes: [] },
  motto: { name: "Motto under the name", desc: "A short line under the business name on the seller's page, set in Profile.", default: false, routes: [] },
  shop: { name: "Shop button (v2)", desc: "\u201cVisit my store\u201d on seller profiles.", default: false, routes: [] },
  googleEveryone: { name: "Google for every complete page (early days)", desc: "Trials and Starter pages also go on Google once the page is complete (logo, photos, priced products, description, city, socials). Pro and Business are always on Google. Switch off later to make Google a Pro feature again.", default: true, routes: [] },
  smartHelp: { name: "Smart helper", desc: "Notices when a seller seems stuck and offers help that fits the moment, walks them through step by step across pages, and can make small changes for them after they confirm. Adds Admin → Where sellers get stuck. Admins always see it, to test.", default: false, routes: [] },
  seasonal: { name: "Seasonal touches", desc: "Soft falling light at Christmas (1–26 Dec) and sparkles at New Year (27 Dec – 6 Jan) in the dashboard\u2019s dark cards. Admins always see them, to preview.", default: false, routes: [] },
  homeApp: { name: "Home-screen app", desc: "Sellers can put Knotfy on their phone\u2019s home screen: the install pop-up, the \u201cGet the Knotfy app\u201d page and the app install itself.", default: false, routes: ["/dashboard/app"] },
  buyerReviews: { name: "Buyer reviews", desc: "Buyers leave stars and a few words on seller pages; sellers ask for reviews from Profile.", default: false, routes: [] },
  callAgent: { name: "Call assistant (v2)", desc: "An AI that answers the seller's missed calls in their business's name, takes orders and messages, and files each call for them. Needs the phone line and voice server set up in Admin \u2192 Call assistant. Admins always see it, to test.", default: false, routes: ["/dashboard/calls"] },
  banner: { name: "Top banner (TikTok style)", desc: "A photo or colour band at the top of seller pages that melts into a calm page; the name sits on the fade and the stats become a quiet row. Sellers set it in Profile \u2192 Banner. The full-page gradient is retired while it's on. Admins always see it, to test (?banner=0 hides it).", default: false, routes: [] },
  bannerVideo: { name: "Banner video", desc: "Sellers can put a short silent video (up to 8 seconds) across the top of their page instead of a photo. It loops without a jump and melts into the page. Needs Top banner. Knotfy's own pages and admins always have it, to test.", default: true, routes: [] },
  films: { name: "Ad films (v2)", desc: "Sellers pick products and a style, and get a short voiced ad film of their shop made by our film engine. Films are rendered by the film worker on Tim's Mac (studio/pro/worker.mjs), so it must be running. Admins always see it, to test.", default: false, routes: ["/dashboard/films"] },
  albums: { name: "Project albums", desc: "Each project, listing or product photo can open its own page with more photos, one short video, a before/after slider and dated stages (Site Diary). Sellers fill it in from Profile \u2192 Photos \u2192 Album. Admins always see it, to test.", default: false, routes: [] },
  verification: { name: "Get verified (v2)", desc: "Sellers who meet every requirement (2 months on Knotfy, steady sales, 10 sales, 3+ buyer reviews at 4★, no reports) send their ID and a selfie for the verified badge. Admins can give the badge directly in Users either way.", default: false, routes: ["/dashboard/verify"] },
} as const;
export type Feature = keyof typeof FEATURES;

export async function featureOn(f: Feature) {
  // If the setting can't be read (database waking up), fall back to the default instead of breaking the page.
  const row = await db.setting.findUnique({ where: { key: `feature:${f}` } }).catch(() => null);
  return row ? row.value === "on" : FEATURES[f].default;
}

/** On for this user: switched on, or the user is an admin (admins preview features before launch). */
export async function featureFor(f: Feature, user: { role: string }) {
  return user.role === "admin" || (await featureOn(f));
}

export async function setFeature(f: Feature, on: boolean) {
  await db.setting.upsert({ where: { key: `feature:${f}` }, update: { value: on ? "on" : "off" }, create: { key: `feature:${f}`, value: on ? "on" : "off" } });
}

/** Every switch at once (one database read). */
export async function featureStates(): Promise<Record<Feature, boolean>> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: "feature:" } } }).catch(() => []);
  const out = {} as Record<Feature, boolean>;
  for (const f of Object.keys(FEATURES) as Feature[]) {
    const r = rows.find((x) => x.key === `feature:${f}`);
    out[f] = r ? r.value === "on" : FEATURES[f].default;
  }
  return out;
}

/** Dashboard pages behind a switch: sellers get "not found" while it's off; admins can still open it. */
export async function gate(f: Feature) {
  const { requireUser } = await import("./auth");
  const { notFound } = await import("next/navigation");
  if (!(await featureFor(f, await requireUser()))) notFound();
}

/** What sellers see when a feature launches ("Tell sellers"): plain words, and a page where it actually works. */
export const FEATURE_NEWS: Record<Feature, { title: string; body: string; cta: string; href: string }> = {
  banner: { title: "New: a banner for your page", body: "Put a photo or a colour across the top of your page, like TikTok. It melts into your page so your name stands out.", cta: "Add my banner", href: "/dashboard/profile#banner" },
  bannerVideo: { title: "New: a video at the top of your page", body: "Pick a short video of your shop or products. It plays quietly across the top of your page and melts into it.", cta: "Add my video", href: "/dashboard/profile#banner" },
  films: { title: "New: an ad film of your shop", body: "Pick your products and a style, and get a short ad film with a voice, ready to post on Status, TikTok and Reels.", cta: "Make my film", href: "/dashboard/films" },
  assistant: { title: "New: your AI agent", body: "Tell it what you're selling and it writes your posts, captions and Status in your voice. You approve everything.", cta: "Try it", href: "/dashboard/studio" },
  posters: { title: "New: posters for your products", body: "Pick a design and get a ready-to-post poster with your products, prices and link.", cta: "Make a poster", href: "/dashboard/studio" },
  pageDesign: { title: "New: design your page", body: "Choose a theme, fonts and an announcement bar so your page looks like your brand.", cta: "Design my page", href: "/dashboard/profile" },
  promote: { title: "New: get found and Boost", body: "Get listed on Knotfy Explore and Google so new buyers find you, and run a Boost when you want a rush of chats.", cta: "See how", href: "/dashboard/promote" },
  explore: { title: "New: Knotfy Explore", body: "Buyers can now browse trusted sellers by category and city. See where your business shows up.", cta: "Open Explore", href: "/explore" },
  customers: { title: "New: your customer book", body: "Everyone you log a sale for is saved here, with what they bought and how often, so you can bring them back.", cta: "Open it", href: "/dashboard/customers" },
  report: { title: "New: your weekly report", body: "See which posts and channels brought chats and money this week.", cta: "See my report", href: "/dashboard/report" },
  referrals: { title: "New: refer and earn", body: "Invite other sellers with your link and earn when they subscribe.", cta: "Get my link", href: "/dashboard/referrals" },
  promos: { title: "New offers from Knotfy", body: "Keep an eye out for limited offers from the Knotfy team.", cta: "Got it", href: "" },
  wideProfile: { title: "New: your page looks great on laptops", body: "Buyers on computers now see your page as a full, wide brand page with your products in a grid.", cta: "See my page", href: "/dashboard/profile" },
  motto: { title: "New: add a motto under your name", body: "A short line under your business name, like \u201cBeauty, lifestyle and more\u201d. Buyers see it first.", cta: "Guide me to set it up", href: "/dashboard/profile?guide=motto" },
  shop: { title: "New: Shop button", body: "Add a \u201cVisit my store\u201d button to your page that opens your online store.", cta: "Add mine", href: "/dashboard/profile" },
  googleEveryone: { title: "New: your page can be found on Google", body: "Finish your page (logo, photos, prices, a short description and your city) and buyers searching your business name can find you on Google.", cta: "Finish my page", href: "/dashboard/profile" },
  smartHelp: { title: "New: help that comes to you", body: "Stuck on something? Knotfy now notices and offers to help, shows you step by step where to tap, and can even do small things for you, like adding your city or writing your description. Just tap Need help any time.", cta: "Show me around", href: "/dashboard?help=setup" },
  seasonal: { title: "Happy holidays from Knotfy", body: "A little something for the season in your dashboard. Thank you for selling with Knotfy this year.", cta: "", href: "" },
  homeApp: { title: "New: Knotfy on your home screen", body: "Put Knotfy on your phone like an app. One tap opens your dashboard, no searching, no lost tabs, no app store.", cta: "Add it now", href: "/dashboard/app" },
  callAgent: { title: "New: never miss a call again", body: "When you're busy and can't pick up, your Knotfy assistant answers, tells callers about your products and prices, takes their order or message, and sends you everything.", cta: "Set it up", href: "/dashboard/calls" },
  albums: { title: "New: an album for every project", body: "Give each project, listing or product its own page: more photos, a short video, before and after, and the job stage by stage. Buyers see the work, not just one photo.", cta: "Open an album", href: "/dashboard/profile#photos" },
  verification: { title: "New: the Knotfy verified badge", body: "A seal beside your name that tells every buyer you're real, steady and trusted. See what it takes and send your ID when you're ready.", cta: "See what it takes", href: "/dashboard/verify" },
  buyerReviews: { title: "New: reviews from your buyers", body: "After a sale, send your buyer a one-tap review link on WhatsApp. Their stars show on your page, so new buyers trust you faster.", cta: "Ask for a review", href: "/dashboard/profile?guide=reviews" },
};
