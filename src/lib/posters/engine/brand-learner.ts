import { LearnedBrandProfile } from "./types";
import {
  extractInteractionJson,
  getGeminiClient,
  PLANNER_MODEL,
} from "./poster-engine";

const LEARNED_BRAND_SCHEMA = {
  type: "object",
  properties: {
    companyName: {
      type: "string",
      description: "The official brand or business name.",
    },
    industry: {
      type: "string",
      description:
        "Short industry label (e.g. 'Artisan Bakery', 'SaaS Analytics', 'Streetwear Fashion', 'Dental Clinic').",
    },
    tagline: {
      type: "string",
      description:
        "Short, punchy brand tagline or hero positioning statement (max 60 chars).",
    },
    summary: {
      type: "string",
      description:
        "2-sentence summary of what the business does and who it serves.",
    },
    keyOfferings: {
      type: "array",
      items: { type: "string" },
      description: "3 to 5 core products, services, or signature offerings.",
    },
    valueProposition: {
      type: "string",
      description:
        "The single strongest benefit or hook to advertise on a promotional poster.",
    },
    contactInfo: {
      type: "string",
      description:
        "Clean website domain, city/address, phone, or social handle suitable for a poster footer (e.g. 'WWW.ACME.COM • SAN FRANCISCO').",
    },
    toneOfVoice: {
      type: "string",
      description:
        "Brand tone such as 'Luxury editorial', 'Bold & energetic', 'Warm & friendly', or 'Clean modern tech'.",
    },
    brandColors: {
      type: "array",
      items: { type: "string" },
      description: "Up to 4 hex color codes associated with the brand.",
    },
  },
  required: [
    "companyName",
    "industry",
    "tagline",
    "summary",
    "keyOfferings",
    "valueProposition",
    "contactInfo",
    "toneOfVoice",
    "brandColors",
  ],
};

export function normalizeWebsiteUrl(raw: string): {
  url: string;
  displayDomain: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Website URL is empty.");
  }
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new Error(`Invalid website URL: "${raw}"`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Website URL must start with http:// or https://");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error("Please enter a public website URL.");
  }

  const displayDomain = host.replace(/^www\./, "").toUpperCase();
  return { url: parsed.toString(), displayDomain };
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function extractTagContent(html: string, regex: RegExp): string[] {
  const results: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const cleaned = decodeHtmlEntities(match[1].replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned) results.push(cleaned);
  }
  return results;
}

async function scrapeWebsiteContext(url: string): Promise<{
  textSnapshot: string;
  detectedHexColors: string[];
  logoUrl?: string;
} | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; PosterBossBot/1.0; +https://posterboss.local)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return null;
    }

    const html = (await res.text()).slice(0, 200_000);

    const title = extractTagContent(html, /<title[^>]*>([\s\S]*?)<\/title>/gi)[0] || "";
    const metaDescMatch =
      html.match(
        /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
      ) ||
      html.match(
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i
      );
    const ogTitleMatch = html.match(
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i
    );
    const ogSiteMatch = html.match(
      /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i
    );
    const ogDescMatch = html.match(
      /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i
    );
    const themeColorMatch = html.match(
      /<meta[^>]+name=["']theme-color["'][^>]+content=["'](#[0-9a-fA-F]{3,6})["']/i
    );

    const headings = extractTagContent(html, /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi).slice(
      0,
      20
    );

    // Strip scripts, styles, SVGs, noscript to extract readable body copy
    const bodyText = decodeHtmlEntities(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
        .replace(/<[^>]+>/g, " ")
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 6500);

    const hexMatches = html.match(/#[0-9a-fA-F]{6}\b/g) || [];
    const colorFreq = new Map<string, number>();
    for (const c of hexMatches) {
      const upper = c.toUpperCase();
      if (upper === "#FFFFFF" || upper === "#000000") continue;
      colorFreq.set(upper, (colorFreq.get(upper) || 0) + 1);
    }
    const detectedHexColors = [
      ...(themeColorMatch ? [themeColorMatch[1].toUpperCase()] : []),
      ...[...colorFreq.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([hex]) => hex),
    ].slice(0, 5);

    const sections = [
      `URL: ${url}`,
      title ? `Page Title: ${title}` : "",
      ogSiteMatch ? `Site Name: ${decodeHtmlEntities(ogSiteMatch[1])}` : "",
      ogTitleMatch ? `OG Title: ${decodeHtmlEntities(ogTitleMatch[1])}` : "",
      metaDescMatch
        ? `Meta Description: ${decodeHtmlEntities(metaDescMatch[1])}`
        : "",
      ogDescMatch
        ? `OG Description: ${decodeHtmlEntities(ogDescMatch[1])}`
        : "",
      headings.length ? `Key Headings: ${headings.join(" | ")}` : "",
      detectedHexColors.length
        ? `Detected Brand Hex Colors: ${detectedHexColors.join(", ")}`
        : "",
      bodyText ? `Page Content Excerpt:\n${bodyText}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    // Attempt to discover a crisp brand logo or apple-touch-icon URL
    let logoUrl: string | undefined;
    const logoCandidates: string[] = [];
    const appleIcon = html.match(
      /<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i
    );
    const imgLogo = html.match(
      /<img[^>]+(?:alt|class|id|src)=["'][^"']*logo[^"']*["'][^>]+src=["']([^"']+)["']/i
    );
    const favIcon = html.match(
      /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i
    );
    if (imgLogo?.[1]) logoCandidates.push(imgLogo[1]);
    if (appleIcon?.[1]) logoCandidates.push(appleIcon[1]);
    if (favIcon?.[1]) logoCandidates.push(favIcon[1]);

    for (const cand of logoCandidates) {
      try {
        const resolved = new URL(cand, url).toString();
        if (resolved.startsWith("http://") || resolved.startsWith("https://")) {
          logoUrl = resolved;
          break;
        }
      } catch {
        // Skip invalid URL
      }
    }

    if (bodyText.length < 120 && !title && !metaDescMatch) {
      return null;
    }

    return { textSnapshot: sections, detectedHexColors, logoUrl };
  } catch {
    return null;
  }
}

/**
 * Learns a business's identity, offerings, tone, and contact details directly
 * from its website URL so the user never has to fill out long forms.
 * Uses fast HTML snapshot extraction first, and falls back to Gemini's native
 * `url_context` + `google_search` tools for JS-rendered or protected sites.
 */
export async function learnBrandFromWebsite(params: {
  websiteUrl: string;
  apiKey?: string;
}): Promise<LearnedBrandProfile> {
  const { url, displayDomain } = normalizeWebsiteUrl(params.websiteUrl);
  const client = getGeminiClient(params.apiKey);

  const scraped = await scrapeWebsiteContext(url);

  const systemInstruction = `You are a Brand Intelligence Analyst for an automated poster design platform.
Extract accurate, concise, marketing-ready brand information from the target business website so a poster planner can automatically write promotional copy for this company.
Never invent fake addresses or phone numbers—if only the website URL is known, put the clean website domain (e.g. "${displayDomain}") in contactInfo.`;

  let interaction;
  if (scraped) {
    interaction = await client.interactions.create({
      api_version: "v1beta",
      model: PLANNER_MODEL,
      store: false,
      system_instruction: systemInstruction,
      input: `Analyze this website snapshot and extract the structured brand profile:\n\n${scraped.textSnapshot}`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: LEARNED_BRAND_SCHEMA,
      },
    });
  } else {
    // Fallback for SPAs or sites that block direct server fetch: let Gemini inspect via url_context + google_search
    interaction = await client.interactions.create({
      api_version: "v1beta",
      model: PLANNER_MODEL,
      store: false,
      system_instruction: systemInstruction,
      tools: [{ type: "url_context" }, { type: "google_search" }],
      input: `Visit and research this business website (${url}) and extract its complete structured brand profile so we can design promotional posters for them.`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: LEARNED_BRAND_SCHEMA,
      },
    });
  }

  const parsed = extractInteractionJson<
    Omit<LearnedBrandProfile, "websiteUrl" | "displayDomain" | "learnedAt">
  >(interaction);

  return {
    websiteUrl: url,
    displayDomain,
    ...parsed,
    brandColors:
      parsed.brandColors && parsed.brandColors.length > 0
        ? parsed.brandColors
        : scraped?.detectedHexColors || [],
    logoUrl: scraped?.logoUrl,
    contactInfo: parsed.contactInfo?.trim() || displayDomain,
    learnedAt: new Date().toISOString(),
  };
}
