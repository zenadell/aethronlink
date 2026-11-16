# AethronLink

**Know which post made you money.** WhatsApp links that open the app, tag every chat with where it came from,
and keep working even if your number gets banned.

Strategy and reasoning: [`../STRATEGY_v2.md`](../STRATEGY_v2.md). Original blueprint: [`../AethronLink_Product_and_Business_Blueprint.md`](../AethronLink_Product_and_Business_Blueprint.md).

## Run it

```bash
npm install
npx prisma migrate dev     # creates prisma/dev.db (SQLite)
npm run seed               # optional: demo account with 30 days of sample data
npm run dev                # http://localhost:3000
```

Demo account (local only, from `prisma/seed.mjs`): see the header comment in that file.

## What's built (Release 1)

| Area | Where |
|---|---|
| Landing page | `src/app/page.tsx` |
| Auth (email + password, signed JWT cookie) | `src/app/(auth)`, `src/lib/auth.ts` |
| Smart redirect: 302 for normal browsers; native `whatsapp://` / Android `intent://` for Instagram, TikTok and Facebook in-app browsers; crawler previews not counted | `src/lib/redirect.ts`, `src/app/[slug]` |
| Ref codes stamped into the buyer's first message (`(ref IG-K7Q2)`) | `src/lib/ref.ts` |
| Channels: one URL per place you post (`/amaka/ig`, `/amaka/status`) | `src/lib/channels.ts` |
| Sales ledger: paste a buyer's message, ref auto-detected, revenue credited to the channel | `src/components/log-sale.tsx`, `logSale` in `src/app/dashboard/actions.ts` |
| Dashboard: revenue, handoffs, conversion, revenue per chat, data-driven insight, 30-day chart, channel leaderboard | `src/app/dashboard/page.tsx` |
| Ban switch: backup number, one-tap reroute of every link and QR | `setBackup` action, link detail page |
| QR codes (PNG 1200px + SVG) per channel | `src/app/api/qr/route.ts` |
| **Trust page** at `/p/<slug>`: seller's terms plus facts we can confirm (time on platform, same number since, sales logged), masked number to stop impersonators, buyer safety tip, private reporting | `src/app/p/[slug]`, `src/lib/trust.ts` |
| **Weekly money report**: this week vs last, best day, per-channel trends, rule-based insights; send to own WhatsApp, copy, or Monday email | `src/app/dashboard/report`, `src/lib/report.ts` |
| Monday email cron (`vercel.json`, needs `CRON_SECRET`; sends via Resend if `RESEND_API_KEY` is set, otherwise logs) | `src/app/api/cron/weekly-report` |

## AI (OpenAI or Claude)

Set `OPENAI_API_KEY` (default model `gpt-6-luna`) or `ANTHROPIC_API_KEY` (default `claude-opus-5-5`) to switch on the AI features. If both are set, OpenAI is used unless `AI_PROVIDER=anthropic`. `AI_MODEL` overrides the model. Without a key each feature runs a rule-based version, so dev and outages still work. Provider code lives in `lib/ai.ts` (`askJSON`): OpenAI uses the Responses API with Zod structured outputs; Claude uses structured outputs with server-side refusal fallback.

- **Sale capture** (Log a sale → *Read it*): paste a chat or bank/POS alert, or drop a screenshot. Reads amount, buyer, phone, item and ref; the seller confirms before saving. Screenshots need AI; text works either way.
- **Customer book** (`/dashboard/customers`): built from logged sales (name/phone). Repeat buyers, top spenders, "gone quiet" (30+ days) with a one-tap AI **win-back** message that opens WhatsApp to that buyer.
- **AI Studio** (`/dashboard/studio`): three captions + Status text + hashtags per product (text or photo), each ending in the tracked link for the chosen channel; tones include Pidgin. *Answer a buyer* drafts replies from the seller's trust-page policies and flags missing info instead of inventing it.
- **Growth coach** (overview): candidate moves are computed by rules from real numbers (`lib/coach.ts`); Claude only picks the top three and rewrites them. Cached once per day per seller (`CoachNote`).

Limits: 15 AI actions a month on Free, 600 on Seller (`AI_LIMITS` in `lib/ai.ts`, counted in `AiUsage`). Only successful AI calls are charged.

## Billing (Paystack)

Seller plan: ₦1,500/week, ₦4,500/month or ₦45,000/year, either **auto-renew** (Paystack subscription) or **pay once** (no automatic charge). Limits live in `src/lib/plans.ts`. Downgrading never deletes data or breaks shared links; it only pauses Seller features.

1. Put your **test** secret key in `.env` as `PAYSTACK_SECRET_KEY`.
2. Run `PAYSTACK_SECRET_KEY=sk_test_xxx node scripts/paystack-setup.mjs` and paste the three `PAYSTACK_PLAN_*` lines into `.env`.
3. In the Paystack dashboard, set the webhook URL to `https://<your-domain>/api/billing/webhook` (needs a public URL; use a tunnel such as ngrok locally).
4. Pay with a Paystack test card, then switch to live keys and re-run step 2 in live mode.

How it works: checkout → Paystack → `/api/billing/callback` verifies the transaction server-side. `/api/billing/webhook` (HMAC-SHA512 signed) handles renewals (`charge.success`), `subscription.create`, `subscription.not_renew`/`disable`. Every activation is idempotent on the Paystack reference, so the callback and webhook can't double-credit. Without a key in development, checkout goes to a local test page (`/dashboard/billing/mock`).

## Billing reminders

Daily job `/api/cron/billing-reminders` (08:00 UTC in `vercel.json`, needs `CRON_SECRET`), logic in `src/lib/reminders.ts`:

| Reminder | Who | When |
|---|---|---|
| Ends soon | Pay-once sellers | 3 days before (1 day for weekly) |
| Renewing soon | Yearly auto-renew | 7 days before the charge |
| Renewal failed | Auto-renew, card declined | Immediately, from Paystack's `invoice.payment_failed` webhook |
| Seller has ended | Anyone not renewed | After the 3-day grace period |

Each reminder is recorded per billing period before sending, so retries and repeated webhooks never send it twice. A failed send is released and retried the next day. The dashboard shows a matching banner (`src/components/billing-banner.tsx`).

## Pricing and access (`lib/plans.ts → access()`)

- **7-day trial** starts with the first link; **one trial per WhatsApp number** (`TrialClaim`), so a new email can't restart it.
- **Pro** (₦1,500/week, ₦4,500/month, ₦45,000/year). Paying during a trial never wastes trial days.
- When time runs out: **3-day grace** (everything on, reminders), then **links pause** (buyers see a paused page). Names stay reserved; renewing switches everything back on instantly.
- States: `trial · pro · grace · expired · new · suspended`. `effectivePlan()` maps them onto the older `seller/free` limits.

## Get Found and Boost

- **Explore** (`/explore`, `/explore/[category]`): approved listings by category and city, sponsored (live Boost) first. Sellers ask from **Promote**; an admin approves. Approval adds an `explore` channel, so those chats are counted. Trust pages of approved listings are indexable, with LocalBusiness JSON-LD; `sitemap.xml` and `robots.txt` are generated.
- **Boost**: seller picks budget (from ₦5,000; 85% ad spend, 15% fee), days, cities; AI writes the ad; pays via Paystack (metadata `kind=boost`). Payment creates an `ad-xxxxx` channel. The team launches it in Meta Ads Manager with that tracked link, then marks it live/finished (or rejected + refund) in `/admin/boosts`; the seller is emailed at each step and sees chats/sales from the ad.

## Where users come from

`middleware.ts` stores a first-touch cookie on marketing pages (`?src=`/utm, in-app browser, referrer). At signup we save the source plus city-level IP location from Vercel headers (`x-vercel-ip-*`). Buyer taps also store region and city. Share `/?src=status`, `/?src=ig`, `/?src=tt` so every post is counted.

## Admin (`/admin`)

Admins: `role = "admin"`, or any email in `ADMIN_EMAILS` (promoted on first visit). Every action is written to `AdminAudit`.

- **Overview:** MRR, revenue, signups, trial → paid, chats, sales; signups and revenue charts; signup sources; Nigeria map and top cities; activation funnel; live activity.
- **Users:** search and filter by state and source; profile with plan, source, location, links, payments, emails; give Pro, extend trial, end access, suspend, make admin, **view as user** (banner to return).
- **Money:** MRR/ARR, plans by interval, failed renewals, all payments and Boost purchases.
- **Moderation:** Explore approvals, buyer reports, automatic signals (trial reuse, repeated reports, signup bursts).
- **Boosts:** launch queue with the tracked ad link to copy into Meta, live/finished/refund steps and results.
- **Emails:** broadcast to a segment, AI-drafted, live preview; unsubscribed users skipped.
- **AI assistant:** plain-English questions answered from a fixed set of read-only lookups (`lib/admin/assistant.ts`); works without AI as a keyword router.

Local demo data: `node prisma/seed.mjs && node prisma/seed-admin.mjs` (adds 90 fake `@seed.example.test` accounts).

## Accounts and email

- **Sign-in:** email + password (bcrypt) or **Google** (own OAuth 2.0 code flow with PKCE, ID token verified against Google's keys; `lib/google.ts`). A Google login with a verified email links to an existing account with the same email. The button only shows when `GOOGLE_CLIENT_ID`/`SECRET` are set. Redirect URI: `{NEXT_PUBLIC_APP_URL}/api/auth/google/callback`.
- **Password reset:** `/forgot` → email link (1 hour). The token carries a fingerprint of the current password hash, so it works once. Always answers the same way, so it can't reveal who has an account.
- **Email confirmation:** soft (users can keep working); a banner and Settings offer "Resend". Tokens in `lib/tokens.ts`.
- **Email system** (`lib/mail/`): one template (`template.ts`), one sender (`index.ts → deliver`) that logs every email in `EmailLog` (unique per user + kind + key), so triggers never double-send. Optional emails (`tips`) respect the user's choice and carry one-click unsubscribe headers.

| Trigger | Email | Optional |
|---|---|---|
| Sign up (password) | Confirm email + Welcome | no |
| Sign up (Google) | Welcome | no |
| `/forgot` | Reset link | no |
| Password reset done | Password changed | no |
| Link created | Your link is live (+ every channel link) | no |
| First non-bot tap on any link (sent after the redirect via `after()`) | First buyer tapped your link | no |
| First sale logged | First sale | no |
| Ban switch on/off | Security notice | no |
| Payment activated | Receipt | no |
| Daily cron `/api/cron/lifecycle` | No link after 24h · no chats after 3 days · 20+ chats/week but no sales | yes, once each |
| Weekly / daily crons | Monday report · billing reminders | report: yes |

Preview designs locally at `/api/dev/email?kind=welcome|first_chat|receipt` (404 in production).

## Link previews and landing

- **Preview card:** WhatsApp, Instagram, X and Facebook crawlers get Open Graph tags. The image is the seller's own photo (or a frame from a video), cropped in the browser to 1200×630 JPEG and stored on `Link.previewImage`; without one, `/api/preview/[id]` renders a branded card with `next/og`. The Prisma client omits `previewImage` from every query unless selected.
- **Landing per channel:** "Chat" (default) 302s straight to WhatsApp. "Page first" sends the tap to the trust page (`/p/slug?via=key`), whose chat button returns to `/slug/key?direct=1`, so the chat keeps that channel's ref prefix. If the trust page is off, it falls back to the chat.

## Deploy (Vercel + Neon)

1. Create a Neon project. Copy the **pooled** connection string (add `?sslmode=require&pgbouncer=true`) and the **direct** one.
2. Push this folder to a GitHub repo and import it in Vercel (framework: Next.js, root: this folder).
3. Set env vars in Vercel: `DATABASE_URL` (pooled), `DIRECT_URL` (direct), `AUTH_SECRET` and `CRON_SECRET` (`openssl rand -hex 32` each), `NEXT_PUBLIC_APP_URL` (your Vercel URL, later your domain), `OPENAI_API_KEY`, `AI_MODEL`. Optional: `RESEND_API_KEY`, `EMAIL_FROM`, Paystack keys.
4. Deploy. `npm run build` runs `scripts/prepare-db.mjs`, which switches Prisma to PostgreSQL, generates the client and (on Vercel) runs `prisma db push`, then builds.
5. After adding a domain, update `NEXT_PUBLIC_APP_URL` and redeploy so previews and QR codes use it.

Without Paystack keys, production refuses checkout (the test checkout only runs locally).

## Production notes

- Switch `provider` in `prisma/schema.prisma` to `postgresql` and set `DATABASE_URL`.
- Set a strong `AUTH_SECRET` and `NEXT_PUBLIC_APP_URL` (the public domain used in links and QR codes).
- Not built yet: admin queue for buyer reports, rate limiting on redirects and auth, email verification and password reset.
