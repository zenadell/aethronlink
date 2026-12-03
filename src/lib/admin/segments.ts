export const SEGMENTS = { all: "Everyone", haspage: "Everyone with a page", trial: "On trial", pro: "Paying Pro", grace: "In grace period", expired: "Paused (lapsed)", new: "Signed up, no link yet" } as const;
export type Segment = keyof typeof SEGMENTS;

/** Where an announcement's button can take sellers (their own dashboard pages). */
export const DESTINATIONS = {
  "/dashboard": "Their dashboard",
  "/dashboard/bio-link": "Put my link in my bio (step-by-step)",
  "/dashboard/profile": "Their profile",
  "/dashboard/billing": "Plans",
  "/dashboard/community": "Knotfy community",
} as const;

/** Ready-made announcements (seller-as-hero copy, true claims only), loaded into the composer with one tap. */
export const PRESETS = {
  bio: {
    label: "Put your link in your bio",
    segment: "haspage",
    subject: "Every post you make can send you buyers",
    heading: "One small change: put your link in your bio",
    body: "Think about your last post. Someone liked it, wanted the item, and went to your bio to find out more. If your Knotfy link is there, one tap shows them your products, your prices and a button to chat you on WhatsApp. If it isn't, they often just scroll away.\n\nIt takes one minute: copy your Knotfy link, then paste it in your Instagram bio (Edit profile, then Links) and your TikTok bio (Edit profile, then Website). Put it in your WhatsApp Status too.\n\nFrom then on, every post works for you, and Knotfy shows you which post brought each chat.",
    cta: "Show me how",
    href: "/dashboard/bio-link",
  },
} as const;
