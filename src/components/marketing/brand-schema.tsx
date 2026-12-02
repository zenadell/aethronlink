/**
 * Knotfy's identity for Google, Bing and AI assistants: who we are, our logo, what we do and where.
 * Without this, Google's AI Overview guessed "Knotfy" was a typo for "knotty". Static: no database read.
 * Add Knotfy's own social profiles to KNOTFY_SOCIALS (comma-separated URLs) to link them as the same brand.
 */
export function BrandSchema() {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
  const sameAs = (process.env.KNOTFY_SOCIALS ?? "").split(",").map((s) => s.trim()).filter((s) => /^https:\/\//.test(s));
  const description = "Knotfy is not a store or marketplace. It is a Nigerian growth platform for businesses that sell on WhatsApp: one premium business profile link connecting products, social accounts, WhatsApp ordering and seller details; trust tools that help buyers make informed decisions; sales tracking; an AI assistant; poster designs; and Instagram and Facebook promotion. Buyers can discover approved seller profiles on Knotfy Explore by category and city.";
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization", "@id": `${base}/#organization`, name: "Knotfy", alternateName: ["Knotfy WhatsApp", "knotfy.com"], url: base,
        logo: { "@type": "ImageObject", url: `${base}/icon.png`, width: 512, height: 512 }, image: `${base}/icon.png`,
        description, slogan: "Turn every social post into a trusted WhatsApp sale.", areaServed: { "@type": "Country", name: "Nigeria" },
        knowsAbout: ["WhatsApp commerce", "WhatsApp business profiles", "Social media selling", "Sales attribution", "Buyer trust for online sellers", "Instagram and Facebook advertising", "Small business marketing in Nigeria"],
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "WebSite", "@id": `${base}/#website`, name: "Knotfy", url: base, description, inLanguage: "en-NG", publisher: { "@id": `${base}/#organization` },
        potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${base}/explore?q={search_term_string}` }, "query-input": "required name=search_term_string" },
      },
      {
        "@type": ["SoftwareApplication", "WebApplication"], "@id": `${base}/#app`, name: "Knotfy", applicationCategory: "BusinessApplication", operatingSystem: "Web, iOS, Android", url: base,
        description, publisher: { "@id": `${base}/#organization` }, featureList: ["Professional seller profile link", "Product and social links", "WhatsApp ordering", "Buyer trust page", "Sales tracking", "AI sales assistant", "Instagram and Facebook promotion", "Backup-number protection"],
        offers: { "@type": "AggregateOffer", priceCurrency: "NGN", lowPrice: 3000, highPrice: 10000, offerCount: 3 },
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
