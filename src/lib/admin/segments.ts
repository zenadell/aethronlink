export const SEGMENTS = { all: "Everyone", haspage: "Everyone with a page", trial: "On trial", pro: "Paying Pro", grace: "In grace period", expired: "Paused (lapsed)", new: "Signed up, no link yet" } as const;
export type Segment = keyof typeof SEGMENTS;

/** Where an announcement's button can take sellers (their own dashboard pages). */
export const DESTINATIONS = {
  "/dashboard": "Their dashboard",
  "/dashboard?menu=1": "Open the menu (☰) on their phone",
  "/dashboard?help=setup": "Walk them through setting up their page (Smart helper)",
  "/dashboard/bio-link": "Put my link in my bio (step-by-step)",
  "/dashboard/profile": "Their profile",
  "/dashboard/profile?kind=trade": "Set up a trade or service page (builders, plumbers…)",
  "/dashboard/billing": "Plans",
  "/dashboard/community": "Knotfy community",
} as const;

/** Pictures an announcement can show at the top of the pop-up and in the email (files in public/announce). */
export const PICTURES = {
  "": "No picture",
  "/announce/new-menu.jpg": "New menu: before and after",
} as const;

/** Words replaced for each person when an announcement is sent. */
export const PLACEHOLDERS = { "{first}": "their first name", "{business}": "their business name", "{link}": "their own Knotfy link (knotfy.com/their-name)" } as const;

/** Ready-made announcements (seller-as-hero copy, true claims only), loaded into the composer with one tap. */
export const PRESETS = {
  trades: {
    label: "Now open to trades and services",
    segment: "all",
    subject: "Knotfy is now open to builders, plumbers and every trade",
    heading: "Your work, on one page that wins clients",
    body: "Hi {first},\n\nA client hears about a builder and wants to hire him. Before paying anyone, they want to see his past jobs, how long he has done this, and whether he is free. Most tradespeople have nothing to show them except a WhatsApp chat.\n\nKnotfy now has pages made for trades and services: builders, plumbers, electricians, welders, painters, carpenters, tilers and more. Your page shows your finished projects in photos and video, your years of experience, the jobs you have done, the towns you work in, and when you are free. Clients tap Request a quote and it opens your WhatsApp.\n\nKnow someone who does this kind of work? Forward this to them.\n\nSell products instead? Nothing changes for you. Set up or open your seller page here: https://knotfy.com/dashboard/profile",
    cta: "Set up a trade page",
    href: "/dashboard/profile?kind=trade",
    image: "",
  },
  bio: {
    label: "Put your link in your bio",
    segment: "haspage",
    subject: "Every post you make can send you buyers",
    heading: "One small change: put your link in your bio",
    body: "Hi {first},\n\nThink about your last post. Someone liked it, wanted the item, and went to your bio to find out more. If your Knotfy link is there, one tap shows them your products, your prices and a button to chat you on WhatsApp. If it isn't, they often just scroll away.\n\nYour link is {link}\n\nIt takes one minute: copy it, then paste it in your Instagram bio (Edit profile, then Links) and your TikTok bio (Edit profile, then Website). Put it in your WhatsApp Status too.\n\nFrom then on, every post works for you, and Knotfy shows you which post brought each chat.",
    cta: "Show me how",
    href: "/dashboard/bio-link",
    image: "",
  },
  helper: {
    label: "Smart helper launch",
    segment: "haspage",
    subject: "Stuck on something? Knotfy now notices, and helps",
    heading: "Help that comes to you",
    body: "Hi {first},\n\nEver opened Knotfy, looked around, and weren't sure where to tap next? You don't have to figure it out alone any more.\n\nKnotfy now notices when something is taking a while and offers to help, right there on the page. It can show you step by step exactly where to tap, take you straight to the right place, and even do small things for you once you say yes, like adding your city or writing your description.\n\nAnd any time you have a question, tap Need help and ask in your own words, even Pidgin.\n\nTap below and we'll walk you through your page together.",
    cta: "Show me around",
    href: "/dashboard?help=setup",
    image: "",
  },
  winback: {
    label: "Win back: finish your page with us",
    segment: "new",
    subject: "Let's set up your page together, it takes 2 minutes",
    heading: "Your page is 2 minutes away",
    body: "Hi {first},\n\nYou signed up for Knotfy but your page isn't live yet. If setting it up felt like a lot, that's on us, and we've made it much easier.\n\nTap the button below and Knotfy walks you through it, one step at a time: your business name, your WhatsApp number, a few photos. If you get stuck, help appears right there on the screen.\n\nIn about 2 minutes, buyers who see your posts can see your products, your prices and a button to chat you on WhatsApp.\n\nTim\nFounder, Knotfy",
    cta: "Set up my page with me",
    href: "/dashboard?help=setup",
    image: "",
  },
  menu: {
    label: "New menu: everything in one place",
    segment: "haspage",
    subject: "Everything on Knotfy, now in one place",
    heading: "Find anything on Knotfy in one tap",
    body: "Hi {first},\n\nSome of you told us things on Knotfy were hard to find. You were right, so we changed it.\n\nTap \u2630 at the top left of your dashboard. Everything is in one menu, grouped and explained in plain words: your page, your sales, ways to get more buyers, and your account.\n\nLooking for something? Type it in the search box at the top of the menu, like \u201cprice\u201d or \u201cInstagram\u201d, or tap Need help and ask in your own words.\n\nNothing was removed. It's all just easier to find.",
    cta: "Open the menu",
    href: "/dashboard?menu=1",
    image: "/announce/new-menu.jpg",
  },
} as const;
