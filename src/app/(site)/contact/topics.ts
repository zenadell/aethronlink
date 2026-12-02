/** Contact topics: each goes to its own inbox (all forwarded to the team's Gmail by ImprovMX). */
export const TOPICS = {
  support: { label: "Help with my account", to: "support@knotfy.com", blurb: "Links, your page, posters, your assistant, anything not working." },
  billing: { label: "Payments and plans", to: "billing@knotfy.com", blurb: "Charges, receipts, refunds, upgrading or cancelling." },
  partner: { label: "Partnerships and press", to: "hello@knotfy.com", blurb: "Working together, interviews, media and investors." },
  other: { label: "Something else", to: "hello@knotfy.com", blurb: "Ideas, feedback, or just saying hello." },
} as const;
export type Topic = keyof typeof TOPICS;
