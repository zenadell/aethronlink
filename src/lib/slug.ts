export const RESERVED = new Set(["go", "outreach", "campaigns", "explore", "promote", "admin", "sitemap", "forgot", "reset", "verify", "settings", "studio", "customers", "unsubscribe", "auth", 
  "admin","api","app","login","logout","signup","register","dashboard","settings","profile",
  "pricing","about","contact","help","support","privacy","terms","auth","static","_next",
  "go","r","p","t","launch","waitlist","report","links","sales","new","edit","account","billing","blog","docs","status","www",
]);

export function normalizeSlug(s: string) {
  return s.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-");
}

export function slugError(slug: string): string | null {
  if (slug.length < 3) return "At least 3 characters";
  if (slug.length > 32) return "32 characters max";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return "Letters, numbers and single hyphens only";
  if (RESERVED.has(slug)) return "That name is reserved";
  return null;
}
