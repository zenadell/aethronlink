/**
 * Knotfy's 60-day launch script. The daily marketing writer follows it strictly: one entry per day,
 * in order, from the day the script started (Admin → Marketing). After day 60 it repeats days 31–60
 * with fresh wording until a new script is written.
 *
 * Why it looks like this (research, November 2026):
 * - Trust is the biggest problem in Nigerian online selling: "deposit-and-disappear" scams, vendors with
 *   no website, no address, only an IG page. Buyers are scared; honest sellers lose sales because of it.
 *   Knotfy's trust page + professional link answers that directly, so trust is the spine of the story.
 * - Social is the shopfront and WhatsApp is the till: discovery on TikTok/IG, the sale closes in chat.
 *   We speak to sellers who already live in DMs and Status.
 * - What spreads: useful, real-looking content (chat screenshots, tips, checklists) beats ads. Posts
 *   people SAVE and SEND to a friend get pushed by Instagram and TikTok; so most days carry a reason to
 *   save or share. Pure self-promotion stalls, so product posts are kept to about a third.
 * - Founder-led content beats brand content for new products: one optional founder video idea a week.
 * - Timing: Nigerian audiences are most active in the evening (about 7–9pm WAT), with a smaller early
 *   morning window (7–9am). Wednesdays and Fridays are strongest. LinkedIn is weekday mornings.
 *   After two weeks, the real numbers in Instagram/TikTok insights beat any chart: adjust POST_TIMES.
 */

export type Pillar = "problem" | "product" | "teach" | "trust" | "story" | "offer";
export type PlayLayout = "statement" | "steps" | "stat";
export type PlayDay = {
  day: number;
  /** What this day is for (shown to the founder in Admin → Marketing). */
  title: string;
  pillar: Pillar;
  /** Exactly what the post must say: the angle, the facts to use, what to avoid. */
  brief: string;
  /** The first line of every caption (adapt lightly per platform, keep the meaning). */
  hook: string;
  layout: PlayLayout;
  /** "designer" = a library poster remade by the image engine (needs the founder's OK; costs money). */
  format: "signature" | "designer";
  /** The ask at the end. */
  cta: string;
  /** Optional: a 30–60s founder video idea for that week (never required for the post to go out). */
  video?: string;
};

export const PHASES = [
  { from: 1, to: 10, name: "Arrive", goal: "Name the pain every WhatsApp seller feels and introduce Knotfy as the fix. Get the first follows." },
  { from: 11, to: 25, name: "Show it working", goal: "One real feature per post, each tied to a real pain. People should understand Knotfy in 10 seconds." },
  { from: 26, to: 45, name: "Become useful", goal: "Be the page sellers save: tips, checklists, scripts. Knotfy appears as the tool behind the tips." },
  { from: 46, to: 60, name: "Convert", goal: "Clear offers, comparisons and invitations to start the free trial. Keep the useful tone." },
] as const;

/**
 * When each platform's post goes out (Lagos time, 24h), matching the scheduled runs in vercel.json:
 * 8am for X and LinkedIn (morning readers), 7pm for the rest (Nigerian audiences peak in the evening).
 */
export const POST_TIMES: Record<string, string> = {
  x: "08:00", linkedin: "08:00", facebook: "19:00", instagram: "19:00", threads: "19:00", tiktok: "19:00", whatsapp: "19:00",
};
/** Designer posters must be approved before this time, or the day falls back to a Signature design. */
export const APPROVE_BY = "18:00";

/** The rules the writer keeps on every single post of the script. */
export const STRATEGY = `THE LAUNCH SCRIPT (follow it exactly; it was researched and planned for Knotfy):
Who we talk to: Nigerian small businesses that sell on WhatsApp, Instagram and TikTok (fashion, bags, hair, beauty, food, cakes, gadgets, services). Mostly 20–38, mobile only, busy, sceptical of "apps", proud of their hustle.
The one idea: "Your WhatsApp business, made professional." Knotfy makes an honest seller LOOK and WORK like a real brand: one link, a trusted page, AI that writes your posts, and knowing which post made money.
What the link IS: knotfy.com/yourname is the seller's professional profile page: their logo, photos, products and prices, delivery and payment info, refund promise, AND all their socials (Instagram, TikTok, Facebook, X, YouTube, Snapchat, Threads, Telegram, website), with WhatsApp as the order button. Never describe it as "just a WhatsApp link" or "a link that opens your WhatsApp"; it is one link to the whole business.
What Knotfy does NOT do yet (never say or imply it): reply to buyers for the seller, auto-reply on WhatsApp, answer chats while the seller sleeps, or any "AI agent" that talks to buyers. Never call Knotfy an "agent" or "assistant". Never write a hook about slow replies as a problem Knotfy solves.
The enemy (never a person or a company): the chaos of DM-for-price selling, lost chats, banned numbers, and buyers who don't trust vendors because of scammers.
Voice: a smart friend who sells too. Warm, direct, confident, a little playful. Nigerian context (naira, Lagos, Status, DMs, "abeg", "omo" only lightly on TikTok/X). Never corporate, never cringe, never desperate.
Every post must: start with the given HOOK idea as its first line; teach or show ONE thing; give a reason to SAVE it or SEND it to a seller friend when it fits; end with the given CTA.
Never: invent numbers of users, sales, growth, reviews, testimonials or customer names; promise income; attack other apps by name; use more than 2 emojis per caption; write long paragraphs.
Hashtags (Instagram 5–8, TikTok 4–6, X 0–2, LinkedIn 2–3, Threads/Facebook/WhatsApp none): pick from #SmallBusinessNigeria #LagosVendors #WhatsAppBusiness #NaijaBusiness #OnlineVendor #SellOnWhatsApp #AbujaVendors #NigerianEntrepreneur #SmallBusinessTips #Knotfy.
Links: always knotfy.com (Instagram/TikTok: "link in bio").`;

export const PLAYBOOK: PlayDay[] = [
  // ── Phase 1 · Arrive (1–10) ──
  { day: 1, title: "Hello, we're Knotfy", pillar: "story", layout: "statement", format: "signature", hook: "Selling on WhatsApp shouldn't feel like chaos.",
    brief: "Launch post. Say who Knotfy is for (people who sell on WhatsApp/IG/TikTok in Nigeria) and the one idea: your WhatsApp business, made professional. Name the 3 things in one breath: one link to your whole business (profile, products, all your socials and WhatsApp), a page buyers trust, AI that writes your posts. Short and confident, no feature dump.",
    cta: "Follow for tips that help you sell", video: "Founder, 30s, to camera: 'I built Knotfy because I watched good sellers lose buyers to chaos. Here's what it does…' Show your own knotfy.com link opening WhatsApp." },
  { day: 2, title: "The DM-for-price problem", pillar: "problem", layout: "statement", format: "designer", hook: "\"DM for price\" is costing you buyers.",
    brief: "Many buyers never DM; they scroll past when price and details are hidden. Explain the drop-off simply. Fix: a page where buyers see your products, prices, delivery and payment before they chat, then one tap to your WhatsApp. That's the Knotfy page.",
    cta: "Send this to a vendor who still says DM for price" },
  { day: 3, title: "Why buyers don't trust vendors", pillar: "trust", layout: "steps", format: "signature", hook: "Buyers aren't wicked. They've just been scammed before.",
    brief: "Deposit-and-disappear scams made buyers scared; honest sellers pay for it. Three things that make a buyer trust you fast: a real page with your photos, clear delivery & refund terms, a link that always opens the same WhatsApp. Knotfy's trust page has all three.",
    cta: "Save this before your next buyer asks 'are you real?'" },
  { day: 4, title: "One link for everywhere", pillar: "product", layout: "steps", format: "signature", hook: "Your IG bio, Status and TikTok can all lead to one place.",
    brief: "Knotfy gives you knotfy.com/yourname: one professional profile with your logo, products, prices, delivery info and all your socials (Instagram, TikTok, Facebook and more), with WhatsApp one tap away for orders. Steps: 1 pick your name, 2 add your photos, products and socials, 3 paste the link in every bio. Mention it takes minutes and there's a 7-day free trial.",
    cta: "Get your link: knotfy.com" },
  { day: 5, title: "Which post made you money?", pillar: "problem", layout: "statement", format: "signature", hook: "You posted on 4 apps this week. Which one brought the sale?",
    brief: "Most sellers can't tell if Instagram, Status or TikTok made the sale, so they keep guessing. Tease the answer: Knotfy gives each place its own link and every chat arrives with a small code showing where it came from. Curiosity-driven, short.",
    cta: "Follow, we'll show you how tomorrow" },
  { day: 6, title: "Channel links explained", pillar: "product", layout: "steps", format: "designer", hook: "Here's how to know exactly which post made money.",
    brief: "Pay off yesterday. 1 Knotfy makes a link per place (e.g. /yourname/ig, /yourname/status). 2 Each chat arrives with a small ref code like IG-K7Q2. 3 Log the sale and Knotfy shows which channel made money. Simple, visual.",
    cta: "Try it free for 7 days at knotfy.com" },
  { day: 7, title: "What a banned number costs", pillar: "problem", layout: "statement", format: "signature", hook: "If WhatsApp bans your number tonight, where do your buyers go?",
    brief: "Ban = every link on every post is dead; buyers think you've disappeared (and that looks like a scam). Fix: Knotfy's ban switch moves every link to your backup number in one tap. Calm, practical, not fear-mongering.",
    cta: "Save this. Add a backup number today",
    video: "Founder, 30s: show the ban switch in the dashboard. 'If my number gets banned, I tap this, and every link I've ever posted now opens my backup.'" },
  { day: 8, title: "Look professional in 10 minutes", pillar: "teach", layout: "steps", format: "signature", hook: "3 things that make a small business look big.",
    brief: "Practical tip post: 1 one clean link instead of a phone number in your bio, 2 a page with your real photos, delivery and refund terms, 3 a consistent poster style. Knotfy does all three; say it lightly at the end.",
    cta: "Save this and fix one today" },
  { day: 9, title: "AI writes your captions", pillar: "product", layout: "statement", format: "designer", hook: "Tired of writing captions at 11pm?",
    brief: "Knotfy's AI writes your post captions and Status posts, in English or Pidgin, from a few words. Show the before/after idea: 'new bags in, 25k' becomes a caption that sells. No fake outputs or numbers.",
    cta: "Let Knotfy write the next one: knotfy.com" },
  { day: 10, title: "Why we built Knotfy", pillar: "story", layout: "statement", format: "signature", hook: "We're building Knotfy in public. Here's why.",
    brief: "Founder story: Nigerian sellers run real businesses on WhatsApp but the tools were built for websites. Knotfy is built for how we actually sell. Honest, humble, a promise to keep improving from sellers' feedback. Invite replies: what's your biggest selling headache?",
    cta: "Tell us your biggest selling headache" },

  // ── Phase 2 · Show it working (11–25) ──
  { day: 11, title: "The trust page tour", pillar: "trust", layout: "steps", format: "signature", hook: "This is what a buyer sees before they pay you.",
    brief: "Walk through the Knotfy trust page: your photos, socials, delivery areas, payment options and refund promise, then one tap to WhatsApp. Point: buyers decide faster when they see it all in one place.",
    cta: "Build yours free: knotfy.com" },
  { day: 12, title: "Status is your best shop window", pillar: "teach", layout: "steps", format: "signature", hook: "Your WhatsApp Status is free advertising. Are you using it right?",
    brief: "Tip post: post 3–5 Status updates a day (morning, afternoon, evening), price on every product, a clear 'tap the link to order'. Knotfy gives you a Status-only link so you see the sales it brings.",
    cta: "Save this for your next Status" },
  { day: 13, title: "Log a sale in seconds", pillar: "product", layout: "steps", format: "designer", hook: "Bookkeeping in 5 seconds. No notebook.",
    brief: "Knotfy: paste the buyer's message or a payment screenshot and the sale is logged with where it came from. Steps: 1 paste, 2 confirm amount, 3 see it on your dashboard. For sellers who hate spreadsheets.",
    cta: "Start your 7-day free trial" },
  { day: 14, title: "Pricing in your posts", pillar: "teach", layout: "statement", format: "signature", hook: "Put the price. Watch what happens.",
    brief: "Showing prices filters time-wasters and brings serious buyers to your DM. Tip: show the price, an old price if it's on sale, and one line on delivery. Knotfy posters add your price and link for you.",
    cta: "Send this to a seller friend" },
  { day: 15, title: "Your weekly report", pillar: "product", layout: "stat", format: "signature", hook: "Every Monday, your business in one message.",
    brief: "Knotfy's weekly report: what sold, which channel it came from, and what to do next week. Stat field: '1 report every Monday'. No invented numbers.",
    cta: "Get your first report free: knotfy.com" },
  { day: 16, title: "Posters that look designed", pillar: "product", layout: "statement", format: "designer", hook: "Your products deserve better than a plain photo.",
    brief: "Knotfy's posters: Signature designs with your name, logo, photo, price and link in seconds; on Pro, library designs remade for you by AI. Change anything by asking. Visual, aspirational.",
    cta: "Make your first poster: knotfy.com" },
  { day: 17, title: "Win back old customers", pillar: "teach", layout: "steps", format: "signature", hook: "Your next sale is probably someone who bought before.",
    brief: "Returning buyers are the easiest sale. Steps: 1 make a list of past buyers, 2 send a personal message (not a broadcast) with something new, 3 give them a reason to reply today. Knotfy's sales log shows who bought before, and its AI can write the message.",
    cta: "Save this and message 5 old buyers today" },
  { day: 18, title: "Ref codes, simply", pillar: "product", layout: "stat", format: "signature", hook: "That little code in your chat is worth money.",
    brief: "Explain ref codes: every chat from a Knotfy link arrives with a short code (e.g. IG-K7Q2) so you know which post or channel brought that buyer. Stat field: '1 code per chat'.",
    cta: "See where your buyers come from: knotfy.com" },
  { day: 19, title: "Delivery & refund promise", pillar: "trust", layout: "steps", format: "signature", hook: "Write these 3 lines and buyers will trust you more.",
    brief: "Template post: 1 where you deliver and how long, 2 how buyers can pay, 3 what happens if something is wrong. Give example wording. Knotfy shows these on your page automatically.",
    cta: "Save this template" },
  { day: 20, title: "Get found by new buyers", pillar: "product", layout: "statement", format: "designer", hook: "Buyers are searching for sellers like you.",
    brief: "Knotfy Explore: buyers browse sellers by category and city. Pro sellers can be listed, and 'Top of Explore' puts you first for ₦2,000 for 7 days. Keep it factual.",
    cta: "Get listed: knotfy.com" },
  { day: 21, title: "Reply faster, sell more", pillar: "teach", layout: "steps", format: "signature", hook: "A buyer who waits 3 hours buys from someone else.",
    brief: "Tip: speed wins in DM selling. 1 save quick replies for price, delivery and payment, 2 answer with a link to your page, 3 follow up once the next day. Your Knotfy page link answers price, delivery and payment in one tap. Don't state statistics. Never say Knotfy replies for you.",
    cta: "Send this to someone who replies late" },
  { day: 22, title: "Ads that track every chat", pillar: "product", layout: "statement", format: "signature", hook: "Running ads? Know exactly what they bring.",
    brief: "Knotfy Boost: Knotfy runs Instagram/Facebook ads for you from ₦5,000, and every chat from the ad is tracked. For sellers who boosted posts before and never knew if it worked.",
    cta: "Boost with Knotfy: knotfy.com" },
  { day: 23, title: "Starter vs a plain bio", pillar: "offer", layout: "steps", format: "designer", hook: "₦3,000 a month to look like a real brand.",
    brief: "What Starter gives: your link, channel links, trust page, sales tracking, Signature posters. Plans: Starter ₦3,000, Pro ₦5,500, Business ₦10,000 a month, with 7 days free to try. Clear, no pressure.",
    cta: "Start 7 days free" },
  { day: 24, title: "Payday is coming", pillar: "teach", layout: "steps", format: "signature", hook: "Month-end is when buyers have money. Be ready.",
    brief: "Tip for the end-of-month rush: 1 post your best sellers with prices, 2 refresh your Status every few hours, 3 make ordering one tap with your link. If today isn't near month-end, frame it as 'prepare for the next payday'.",
    cta: "Save this for payday" },
  { day: 25, title: "What we've learned so far", pillar: "story", layout: "statement", format: "signature", hook: "25 days of building Knotfy in public. Honest lessons.",
    brief: "Founder reflection: what sellers asked for, what we changed, what's next. Only real things (features that exist). Humble tone. Ask followers what we should build next.",
    cta: "Reply with what we should build next",
    video: "Founder, 45s: 'What I learned in our first month' — 3 quick lessons, end with 'tell me what to build next'." },

  // ── Phase 3 · Become useful (26–45) ──
  { day: 26, title: "Caption formula", pillar: "teach", layout: "steps", format: "signature", hook: "Steal this caption formula.",
    brief: "Formula: 1 hook about the buyer's problem, 2 the product + price, 3 one line of proof or detail (material, size, delivery), 4 tap the link to order. Give one example. Knotfy's AI can write it for you.",
    cta: "Save it for your next post" },
  { day: 27, title: "Photos that sell", pillar: "teach", layout: "steps", format: "designer", hook: "Your phone camera is enough. Do these 3 things.",
    brief: "Tips: 1 daylight near a window, 2 plain background, 3 show it in use (on a person, on a table). Then turn the photo into a poster with Knotfy.",
    cta: "Send this to a vendor friend" },
  { day: 28, title: "How to spot a real vendor (for buyers)", pillar: "trust", layout: "steps", format: "signature", hook: "Buyers: check these 3 things before you pay any vendor.",
    brief: "Shareable buyer guide: 1 a real page with consistent photos and contact, 2 clear delivery and refund terms, 3 a business link that doesn't keep changing numbers. Sellers will share this to show they pass. Lightly: Knotfy pages show all three.",
    cta: "Share this with someone who buys online" },
  { day: 29, title: "Answering 'last price?'", pillar: "teach", layout: "steps", format: "signature", hook: "How to answer \"last price?\" without losing the buyer.",
    brief: "Script: 1 thank them, restate the value (quality, delivery), 2 offer a small extra instead of a big discount (free delivery, a gift), 3 give a deadline. Practical, Nigerian context.",
    cta: "Save this reply" },
  { day: 30, title: "Your shop, open 24/7", pillar: "product", layout: "statement", format: "designer", hook: "You sleep. Your page keeps selling.",
    brief: "The Knotfy page shows your products, prices, delivery and payment any time; buyers tap to WhatsApp when ready. Calm, aspirational.",
    cta: "Open your page free: knotfy.com" },
  { day: 31, title: "Batch your content", pillar: "teach", layout: "steps", format: "signature", hook: "Post every day without posting every day.",
    brief: "Tip: 1 take all your photos on one day, 2 write a week of captions in one sitting (or let Knotfy's AI do it), 3 schedule Status in the morning. Productivity for one-person businesses.",
    cta: "Save this for Sunday" },
  { day: 32, title: "Broadcast vs Status vs groups", pillar: "teach", layout: "steps", format: "signature", hook: "Status, broadcast or groups: which one sells?",
    brief: "Explain each: Status for daily visibility, broadcast for personal offers to past buyers, groups for community. Give each its own Knotfy channel link so you see which actually brings sales. No invented data.",
    cta: "Send this to a WhatsApp seller" },
  { day: 33, title: "Don't lose buyers to a ban", pillar: "product", layout: "steps", format: "signature", hook: "Do this before WhatsApp bans you, not after.",
    brief: "Ban prep checklist: 1 have a backup number ready, 2 never paste your raw number everywhere (use a link you control), 3 add the backup in Knotfy so one tap switches every link.",
    cta: "Save this checklist" },
  { day: 34, title: "The power of a good name", pillar: "teach", layout: "statement", format: "designer", hook: "\"Amaka Bags\" sells better than \"+234 803…\"",
    brief: "A named link (knotfy.com/amakabags) is easier to remember, share and trust than a phone number. Tip on choosing a short, clear business name for your link.",
    cta: "Claim your name: knotfy.com" },
  { day: 35, title: "Know your best channel", pillar: "product", layout: "stat", format: "signature", hook: "Stop posting everywhere equally.",
    brief: "Once Knotfy shows which channel brings sales, put more energy there. Stat field: '1 dashboard'. Encourage a weekly 5-minute check of the numbers.",
    cta: "See your best channel: knotfy.com" },
  { day: 36, title: "Pre-orders without stress", pillar: "teach", layout: "steps", format: "signature", hook: "Selling before stock arrives? Do it the trusted way.",
    brief: "Tips: 1 state the arrival date clearly, 2 take a deposit with written terms, 3 update buyers on your Status/page. Clear terms on your Knotfy page make pre-orders feel safe.",
    cta: "Save this for your next restock" },
  { day: 37, title: "From side hustle to brand", pillar: "story", layout: "statement", format: "designer", hook: "Every big brand started in someone's DMs.",
    brief: "Inspirational but grounded: what changes when a side hustle starts acting like a brand (consistent look, clear terms, tracking sales). Knotfy as the step up. No fake success stories.",
    cta: "Take the step: knotfy.com" },
  { day: 38, title: "Customer follow-up script", pillar: "teach", layout: "steps", format: "signature", hook: "Send this message 3 days after every sale.",
    brief: "Script: 1 check they received it and like it, 2 ask for a photo or a short review, 3 mention what's new. Builds repeat buyers and real social proof. Knotfy keeps your customer list.",
    cta: "Save this script" },
  { day: 39, title: "Your link in every bio", pillar: "teach", layout: "steps", format: "signature", hook: "Where your link should be (most sellers miss #3).",
    brief: "1 Instagram bio, 2 TikTok bio, 3 WhatsApp Business profile 'website' field, 4 every poster. Each with its own Knotfy channel link so you know which works.",
    cta: "Send this to a seller friend" },
  { day: 40, title: "What Pro adds", pillar: "offer", layout: "steps", format: "signature", hook: "When you're ready to look premium.",
    brief: "Pro (₦5,500/month): AI redesign of library posters, page design customisation, listing on Explore, plus everything in Starter. Factual, aspirational, no pressure.",
    cta: "Try Pro free for 7 days" },
  { day: 41, title: "Handling a bad review", pillar: "trust", layout: "steps", format: "designer", hook: "A complaint in public can build trust. Here's how.",
    brief: "1 reply fast and calmly, 2 take details to DM, 3 fix it and say so publicly. Shows future buyers you're real. Your refund promise on your Knotfy page sets expectations upfront.",
    cta: "Save this" },
  { day: 42, title: "Small budget ads", pillar: "teach", layout: "steps", format: "signature", hook: "₦5,000 on ads? Do these 3 things first.",
    brief: "1 use your best-selling product, 2 send clicks to WhatsApp, not a profile, 3 track every chat so you know if it paid. Knotfy Boost does all three. No promised results.",
    cta: "Boost with Knotfy: knotfy.com" },
  { day: 43, title: "Your best seller this week", pillar: "teach", layout: "statement", format: "signature", hook: "Post your best seller again. Yes, again.",
    brief: "Most followers missed it the first time. Repost winners with a fresh photo and caption; check which channel sold it (Knotfy shows this).",
    cta: "Send this to a seller friend" },
  { day: 44, title: "The pro-looking checklist", pillar: "trust", layout: "steps", format: "designer", hook: "Is your business ready for serious buyers?",
    brief: "Checklist: 1 a named link, 2 a page with photos and terms, 3 prices on posters, 4 a backup number. Count how many you have. Knotfy covers all four.",
    cta: "Save this checklist" },
  { day: 45, title: "Halfway honest update", pillar: "story", layout: "statement", format: "signature", hook: "What's new in Knotfy (and what's coming).",
    brief: "Founder update: list real recent improvements (posters, AI post writer, trust page design, ban switch) and invite feedback. Never invent upcoming dates.",
    cta: "Reply with what you need next",
    video: "Founder, 45s screen recording: making a poster in the Studio from 'new bags, 25k' to download. Real, unedited." },

  // ── Phase 4 · Convert (46–60) ──
  { day: 46, title: "A day with Knotfy", pillar: "product", layout: "steps", format: "signature", hook: "Morning to night: selling with Knotfy.",
    brief: "Morning: Knotfy's AI writes today's Status caption. Afternoon: buyers arrive with ref codes. Evening: log sales by pasting the message. Monday: weekly report. Ties it all together.",
    cta: "Start your 7-day trial" },
  { day: 47, title: "Plain bio vs Knotfy", pillar: "offer", layout: "steps", format: "signature", hook: "Phone number in bio vs a Knotfy link.",
    brief: "Compare: a number (no trust, no tracking, dies with a ban) vs a Knotfy link (trusted page, channel tracking, ban switch). No attacks on other apps.",
    cta: "Upgrade your bio: knotfy.com" },
  { day: 48, title: "7 days free", pillar: "offer", layout: "stat", format: "designer", hook: "Try everything for 7 days.",
    brief: "Explain the free trial plainly: it starts with your first link, you get Pro features for 7 days, then choose a plan from ₦3,000. Stat field: '7 days free'.",
    cta: "Start free today" },
  { day: 49, title: "The questions we get", pillar: "offer", layout: "steps", format: "signature", hook: "Your Knotfy questions, answered.",
    brief: "FAQ: Do buyers need an app? (No, the link opens WhatsApp.) What if I'm banned? (Ban switch.) Can I use my own photos? (Yes.) How much? (from ₦3,000/month, 7 days free).",
    cta: "Ask us anything in the comments" },
  { day: 50, title: "Send this to the seller you love", pillar: "trust", layout: "statement", format: "signature", hook: "Know someone who sells on WhatsApp? Send them this.",
    brief: "Pure share post: 'your favourite vendor deserves to look as good as their products'. Short. The share is the goal.",
    cta: "Tag a seller who deserves this" },
  { day: 51, title: "Your page, your style", pillar: "product", layout: "statement", format: "designer", hook: "Make your page look like your brand.",
    brief: "Pro lets sellers customise their page design so it matches their brand. Aspirational, visual.",
    cta: "Design your page: knotfy.com" },
  { day: 52, title: "Small things, big trust", pillar: "teach", layout: "steps", format: "signature", hook: "5-minute fixes that make buyers trust you.",
    brief: "1 a clear profile photo/logo, 2 working delivery info, 3 one line refund promise, 4 a link instead of a raw number, 5 replying within the hour. Knotfy helps with 2–4.",
    cta: "Save this" },
  { day: 53, title: "Your numbers, your power", pillar: "product", layout: "stat", format: "signature", hook: "Sellers who track, grow.",
    brief: "Knowing what sold and from where helps you spend time and money on what works. Knotfy's dashboard and weekly report do the counting. Stat field: '1 tap to log a sale'. No invented growth claims.",
    cta: "Start tracking free: knotfy.com" },
  { day: 54, title: "Business plan", pillar: "offer", layout: "steps", format: "signature", hook: "Selling a lot? Look bigger than you are.",
    brief: "Business (₦10,000/month): everything in Pro, best poster quality and remove Knotfy branding. For established sellers.",
    cta: "See plans: knotfy.com" },
  { day: 55, title: "Seasonal prep", pillar: "teach", layout: "steps", format: "designer", hook: "The next big sales season starts before you think.",
    brief: "Use the next real Nigerian moment from today's date (Christmas, New Year, Valentine's, Easter, Sallah, back-to-school, month-end). 1 stock early, 2 prepare posters now, 3 set up a link for the campaign.",
    cta: "Save this and plan this week" },
  { day: 56, title: "What Knotfy's AI can do", pillar: "product", layout: "steps", format: "signature", hook: "Stop staring at a blank caption.",
    brief: "Real things Knotfy's AI does for the seller: write today's caption, write a Status post, write a message to send to past buyers, explain your numbers. It never talks to buyers itself.",
    cta: "Try it free: knotfy.com" },
  { day: 57, title: "Stop losing chats", pillar: "problem", layout: "statement", format: "signature", hook: "Buried chats are lost sales.",
    brief: "Busy sellers lose buyers in a sea of chats. Knotfy codes every chat by where it came from and keeps your customer list, so following up is easy.",
    cta: "Get organised: knotfy.com" },
  { day: 58, title: "Built in Nigeria, for how we sell", pillar: "story", layout: "statement", format: "designer", hook: "Built for WhatsApp sellers, by people who understand them.",
    brief: "Pride post: naira pricing, Pidgin captions, Status links, ban switch — built for Nigerian selling. Short, proud, warm.",
    cta: "Join us: knotfy.com" },
  { day: 59, title: "Your first week plan", pillar: "offer", layout: "steps", format: "signature", hook: "Starting Knotfy? Do this in your first week.",
    brief: "Day 1 claim your link, day 2 fill your page, day 3 put channel links everywhere, day 4 make 3 posters, day 5–7 log every sale. Practical onboarding.",
    cta: "Start day 1 now: knotfy.com" },
  { day: 60, title: "60 days of Knotfy", pillar: "story", layout: "statement", format: "signature", hook: "60 days ago we said hello. Thank you.",
    brief: "Thank followers, recap what Knotfy is in one line, invite them to keep sharing what they need. Humble, real, no invented numbers.",
    cta: "Start your 7-day free trial" },
];

/** Today's entry: day 1 on the start date; after day 60 it cycles through days 31–60 again. */
export function playFor(dayNumber: number): PlayDay {
  const n = dayNumber <= PLAYBOOK.length ? dayNumber : 31 + ((dayNumber - 61) % 30);
  return PLAYBOOK[Math.max(1, n) - 1];
}
export const phaseOf = (dayNumber: number) => PHASES.find((p) => dayNumber >= p.from && dayNumber <= p.to) ?? { from: 61, to: 9999, name: "Keep going", goal: "Repeat the best of phases 3–4 with fresh wording." };
