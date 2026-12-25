import { SITE_URL } from "@/lib/site";

const data = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  applicationCategory: "EducationalApplication",
  description:
    "Unofficial course planner for engineering students at Linköping University. Not affiliated with the university.",
  inLanguage: "en",
  isAccessibleForFree: true,
  name: "LiTHePlan",
  offers: { "@type": "Offer", price: 0, priceCurrency: "SEK" },
  operatingSystem: "Any",
  url: SITE_URL,
};

/** What the site is, for search engines. */
export default function StructuredData() {
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: React would escape the quotes, and nothing in it comes from a visitor
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
      type="application/ld+json"
    />
  );
}
