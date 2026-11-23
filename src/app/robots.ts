import type { MetadataRoute } from "next";

/**
 * Search engines and AI assistants are welcome on every public page: seller pages and Explore are how
 * sellers get found on Google, Bing, ChatGPT, Perplexity, Gemini and Claude. Private areas stay closed.
 */
const AI_AND_SEARCH = [
  "Googlebot", "Bingbot", "Applebot", "DuckDuckBot", "YandexBot",
  "GPTBot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Perplexity-User", "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "Google-Extended", "Applebot-Extended", "Meta-ExternalAgent", "CCBot", "cohere-ai", "MistralAI-User",
];
const PRIVATE = ["/dashboard", "/admin", "/api/", "/login", "/signup", "/verify", "/reset", "/forgot"];

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return {
    rules: [
      { userAgent: AI_AND_SEARCH, allow: ["/", "/explore", "/p/", "/llms.txt", "/api/photo/", "/api/preview/"], disallow: PRIVATE },
      { userAgent: "*", allow: ["/", "/explore", "/p/", "/llms.txt", "/api/photo/", "/api/preview/"], disallow: PRIVATE },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
