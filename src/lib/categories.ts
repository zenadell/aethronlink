export const CATEGORIES = [
  { key: "fashion", name: "Fashion & bags", emoji: "👜" },
  { key: "beauty", name: "Beauty & skincare", emoji: "💄" },
  { key: "hair", name: "Hair & wigs", emoji: "💇🏾‍♀️" },
  { key: "food", name: "Food & cakes", emoji: "🍰" },
  { key: "gadgets", name: "Phones & gadgets", emoji: "📱" },
  { key: "home", name: "Home & furniture", emoji: "🛋️" },
  { key: "property", name: "Property & agents", emoji: "🏠" },
  { key: "shortlets", name: "Shortlets & hotels", emoji: "🛏️" },
  { key: "services", name: "Services", emoji: "🛠️" },
  { key: "events", name: "Events & planners", emoji: "🎉" },
  { key: "health", name: "Health & fitness", emoji: "💪🏾" },
  { key: "kids", name: "Kids & baby", emoji: "🧸" },
  { key: "other", name: "Other", emoji: "✨" },
] as const;
export type CategoryKey = (typeof CATEGORIES)[number]["key"];
export const categoryName = (k: string) => CATEGORIES.find((c) => c.key === k)?.name ?? "Other";
export const EXPLORE_CHANNEL = { key: "explore", name: "AethronLink Explore", prefix: "EX" };
