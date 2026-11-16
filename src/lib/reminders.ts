import "server-only";
import { Prisma, type User } from "@prisma/client";
import { db } from "./db";
import { sendEmail } from "./email";
import { PRICES, type Interval } from "./plans";

export type ReminderKind = "expiring_soon" | "expired" | "renewing_soon" | "renewal_failed";

const DAY = 864e5;
const app = () => process.env.NEXT_PUBLIC_APP_URL ?? "";
const fmtDate = (d: Date) => d.toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" });
const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);

export function reminderHtml(p: { preheader: string; heading: string; paragraphs: string[]; cta: { label: string; url: string }; footnote?: string }) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f6f5f1;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0b110e">
<span style="display:none;max-height:0;overflow:hidden">${esc(p.preheader)}</span>
<div style="max-width:520px;margin:0 auto;padding:32px 16px">
  <div style="font-weight:700;font-size:15px;letter-spacing:-.2px">AethronLink</div>
  <div style="margin-top:16px;background:#fff;border:1px solid #e4e2da;border-radius:20px;padding:28px 24px">
    <h1 style="margin:0;font-size:22px;line-height:1.25;letter-spacing:-.4px">${esc(p.heading)}</h1>
    ${p.paragraphs.map((t) => `<p style="margin:14px 0 0;font-size:15px;line-height:1.55;color:#2e3833">${t}</p>`).join("")}
    <a href="${p.cta.url}" style="display:block;margin-top:24px;text-align:center;background:#0b110e;color:#fff;text-decoration:none;font-weight:600;padding:14px;border-radius:999px">${esc(p.cta.label)}</a>
  </div>
  ${p.footnote ? `<p style="margin-top:16px;font-size:12px;line-height:1.5;color:#9aa19c;text-align:center">${p.footnote}</p>` : ""}
</div></body></html>`;
}

type Built = { subject: string; html: string };

function build(kind: ReminderKind, u: User): Built {
  const end = u.planExpiresAt!;
  const interval = (u.planInterval ?? "monthly") as Interval;
  const price = PRICES[interval] ?? PRICES.monthly;
  const billing = `${app()}/dashboard/billing`;
  const linksSafe = "Your links, QR codes and trust page keep working whatever you decide.";
  switch (kind) {
    case "expiring_soon":
      return {
        subject: `Your Seller plan ends ${fmtDate(end)}`,
        html: reminderHtml({
          preheader: `Renew for ${price.label}/${price.per} to keep every insight and your Monday report.`,
          heading: `Seller ends on ${fmtDate(end)}`,
          paragraphs: [
            `You chose to pay once, so nothing will be charged automatically. To keep all your insights, the Monday money report and your branded trust page, renew for <b>${price.label} a ${price.per}</b>.`,
            linksSafe,
          ],
          cta: { label: "Renew Seller", url: billing },
        }),
      };
    case "expired":
      return {
        subject: "Your Seller plan has ended (your links still work)",
        html: reminderHtml({
          preheader: "Nothing is deleted. Renew any time to switch your insights back on.",
          heading: "Seller has ended",
          paragraphs: [
            "You're back on Free. <b>Nothing was deleted</b>: your links, QR codes, sales history and trust page all still work.",
            "What's paused: the full weekly insights, the Monday money report, CSV export and links beyond your first. Renew any time and everything switches back on instantly.",
          ],
          cta: { label: "Renew Seller", url: billing },
        }),
      };
    case "renewing_soon":
      return {
        subject: `Your Seller plan renews on ${fmtDate(end)}`,
        html: reminderHtml({
          preheader: `${price.label} will be charged to your saved card.`,
          heading: `Renewing on ${fmtDate(end)}`,
          paragraphs: [
            `Just a heads-up: your yearly Seller plan renews on <b>${fmtDate(end)}</b> for <b>${price.label}</b>, charged by Paystack to your saved card.`,
            "Nothing to do if you want to continue. To stop it, turn off auto-renew before that date. You'll keep Seller until the end of the year you've paid for.",
          ],
          cta: { label: "Manage billing", url: billing },
        }),
      };
    case "renewal_failed":
      return {
        subject: "We couldn't renew your Seller plan",
        html: reminderHtml({
          preheader: "Update your card in a minute to keep Seller features on.",
          heading: "Your renewal payment didn't go through",
          paragraphs: [
            "Paystack tried to charge your saved card for Seller and the payment failed. This usually means the card expired, has insufficient funds, or your bank blocked it.",
            `You keep Seller for a 3-day grace period. Update your card or pay with bank transfer or USSD to keep everything on. ${linksSafe}`,
          ],
          cta: { label: "Update payment", url: billing },
          footnote: "You weren't charged for the failed attempt.",
        }),
      };
  }
}

/** Claims the reminder first (unique row), then sends. If sending fails the claim is released so tomorrow's run retries. */
export async function sendReminder(u: User, kind: ReminderKind) {
  if (!u.planExpiresAt) return "skipped" as const;
  const key = u.planExpiresAt.toISOString().slice(0, 10);
  let claim;
  try {
    claim = await db.reminder.create({ data: { userId: u.id, kind, key } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "duplicate" as const;
    throw e;
  }
  const { subject, html } = build(kind, u);
  const res = await sendEmail({ to: u.email, subject, html });
  if (!res.ok) {
    await db.reminder.delete({ where: { id: claim.id } });
    return "failed" as const;
  }
  return "sent" as const;
}

/** Runs daily. Decides who needs which reminder based on their billing period. */
export async function runBillingReminders(now = new Date()) {
  const t = now.getTime();
  const sellers = await db.user.findMany({
    where: { plan: "seller", planExpiresAt: { gt: new Date(t - 6 * DAY), lt: new Date(t + 8 * DAY) } },
  });
  const tally: Record<string, number> = {};
  for (const u of sellers) {
    const left = u.planExpiresAt!.getTime() - t;
    let kind: ReminderKind | null = null;
    // Access lasts 3 days past the end date (see GRACE in plans.ts), so "ended" only goes out once it really has.
    // Failed auto-renewals already got their own email, but if the card is never fixed they still hear that Seller ended.
    if (left <= -3 * DAY) kind = "expired";
    else if (left <= 0) kind = null;
    else if (!u.autoRenew) kind = left <= (u.planInterval === "weekly" ? 1 : 3) * DAY ? "expiring_soon" : null;
    else if (u.planInterval === "annually" && left <= 7 * DAY) kind = "renewing_soon";
    if (!kind) continue;
    const r = await sendReminder(u, kind);
    tally[`${kind}:${r}`] = (tally[`${kind}:${r}`] ?? 0) + 1;
  }
  return { checked: sellers.length, ...tally };
}
