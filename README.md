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

## Production notes

- Switch `provider` in `prisma/schema.prisma` to `postgresql` and set `DATABASE_URL`.
- Set a strong `AUTH_SECRET` and `NEXT_PUBLIC_APP_URL` (the public domain used in links and QR codes).
- Not built yet (Release 2): billing (Paystack), plan limits, trust page, weekly money report, rate limiting on redirects and auth, email verification and password reset.
