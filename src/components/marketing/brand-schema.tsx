/**
 * Knotfy's identity for Google, Bing and AI assistants: who we are, our logo, what we do and where.
 * Without this, Google's AI Overview guessed "Knotfy" was a typo for "knotty". Static: no database read.
 * Add Knotfy's own social profiles to KNOTFY_SOCIALS (comma-separated URLs) to link them as the same brand.
 */
export function BrandSchema() {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
  const sameAs = (process.env.KNOTFY_SOCIALS ?? "").split(",").map((s) => s.trim()).filter((s) => /^https:\/\//.test(s));
  const description = "Knotfy is a Nigerian platform for businesses that sell on WhatsApp. It gives sellers one branded link to their profile, socials and WhatsApp, a trusted business page, tracking that shows which post or ad brought each sale, an AI sales agent, poster designs and managed Instagram and Facebook ads. Buyers use Knotfy Explore to find trusted sellers by category and city.";
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization", "@id": `${base}/#organization`, name: "Knotfy", alternateName: ["Knotfy WhatsApp", "knotfy.com"], url: base,
        logo: { "@type": "ImageObject", url: `${base}/icon.png`, width: 512, height: 512 }, image: `${base}/icon.png`,
        description, slogan: "Turn every post into a WhatsApp sale.", areaServed: { "@type": "Country", name: "Nigeria" },
        knowsAbout: ["WhatsApp commerce", "WhatsApp business links", "Social media selling", "Sales attribution", "Small business marketing in Nigeria"],
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "WebSite", "@id": `${base}/#website`, name: "Knotfy", url: base, description, inLanguage: "en-NG", publisher: { "@id": `${base}/#organization` },
        potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${base}/explore?q={search_term_string}` }, "query-input": "required name=search_term_string" },
      },
      {
        "@type": "SoftwareApplication", "@id": `${base}/#app`, name: "Knotfy", applicationCategory: "BusinessApplication", operatingSystem: "Web, iOS, Android", url: base,
        description, publisher: { "@id": `${base}/#organization` },
        offers: { "@type": "AggregateOffer", priceCurrency: "NGN", lowPrice: 3000, highPrice: 10000, offerCount: 3 },
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
