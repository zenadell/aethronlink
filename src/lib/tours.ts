/**
 * Step-by-step "show me" walk-throughs. Each step points at a real thing on a real page: a Profile section
 * ("guide:<key>", the same markers the spotlight uses) or a button marked data-tour="<name>". Tours can
 * cross pages: the runner opens the step's page, waits for the button, lights it up and explains it.
 */
export type TourStep = { path: string; target: string; title: string; body: string };
export type TourKey = keyof typeof TOURS;

const P = "/dashboard/profile";
const S = {
  logo: { path: P, target: "guide:logo", title: "Your logo", body: "Tap the round picture to add your logo, or a clear photo of you. It's the first thing buyers see." },
  photos: { path: P, target: "guide:photos", title: "What you sell", body: "Tap “Add photo” and pick photos of your products. Add at least 3: buyers trust what they can see." },
  products: { path: P, target: "guide:photos", title: "Names and prices", body: "Tap a product photo, type its name and price, then tap Save. Buyers who already know the price message you ready to buy." },
  bio: { path: P, target: "guide:bio", title: "Your description", body: "Tap “Write it from my page” and Knotfy writes two clear lines for you. You can change any word." },
  city: { path: P, target: "guide:city", title: "Your city", body: "Type where you are, like “Lekki, Lagos”. Buyers near you can find you, even on Google." },
  category: { path: P, target: "guide:category", title: "What you sell", body: "Pick your type of business. If it isn't listed, choose “Something else” and type it." },
  promises: { path: P, target: "guide:promises", title: "Delivery and payment", body: "Say how long delivery takes, where you deliver, how buyers pay and your refund rule. It answers the questions buyers ask in every chat." },
  save: { path: P, target: "tour:save", title: "Save", body: "Tap Save changes. Your page updates for buyers straight away." },
  social: { path: P, target: "guide:social", title: "Your Instagram or TikTok", body: "Type your username and tap Save, then “Check it opens”. Buyers look you up before they pay." },
  share: { path: "/dashboard/bio-link", target: "tour:copy", title: "Put your link in your bio", body: "Tap Copy, open Instagram → Edit profile → Links and paste it. Do the same on TikTok. Every post now sends buyers to your page." },
  sale: { path: "/dashboard", target: "tour:sale", title: "Log a sale", body: "Each time someone pays you, tap here and type the amount. Knotfy shows which post brought the money." },
  menu: { path: "/dashboard", target: "tour:menu", title: "Everything is in here", body: "Tap ☰ to see all of Knotfy in one place, grouped, with a search box. Can't find something? Search it." },
} satisfies Record<string, TourStep>;

export const TOURS = {
  setup: { title: "Set up your page", steps: [S.logo, S.photos, S.products, S.bio, S.city, S.save, S.social, S.share] },
  logo: { title: "Add your logo", steps: [S.logo] },
  photos: { title: "Add your products", steps: [S.photos, S.products] },
  products: { title: "Add names and prices", steps: [S.products] },
  bio: { title: "Write your description", steps: [S.bio, S.save] },
  city: { title: "Add your city", steps: [S.city, S.save] },
  category: { title: "Choose what you sell", steps: [S.category, S.save] },
  promises: { title: "Add delivery and payment", steps: [S.promises, S.save] },
  social: { title: "Add your Instagram or TikTok", steps: [S.social] },
  share: { title: "Put your link in your bio", steps: [S.share] },
  sale: { title: "Log a sale", steps: [S.sale] },
  menu: { title: "Find anything", steps: [S.menu] },
} as const;

export const TOUR_KEYS = Object.keys(TOURS) as TourKey[];
export const startTour = (key: TourKey) => window.dispatchEvent(new CustomEvent("kn-tour", { detail: { key } }));
