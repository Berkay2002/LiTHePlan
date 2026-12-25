import { SITE_URL } from "@/lib/site";
import { JsonLd } from "./json-ld";

/** What the site is, for search engines. */
export default function StructuredData() {
  return (
    <JsonLd
      graph={[
        // The name that Google shows above a result
        { "@type": "WebSite", name: "LiTHePlan", url: SITE_URL },
        {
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
        },
      ]}
    />
  );
}
