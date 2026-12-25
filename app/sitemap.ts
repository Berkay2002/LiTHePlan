import type { MetadataRoute } from "next";
import rules from "@/data/programme-rules.json";
import { catalogue } from "@/lib/catalogue";
import { SITE_URL } from "@/lib/site";

/**
 * Saved plans are left out: nobody who saved one asked for it to be found by search engines.
 * A date only where we know it: the day the university's pages were read. The other pages have none.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const { builtAt, courses, programmes } = catalogue;
  const withRules = [builtAt, rules.builtAt].sort().at(-1);
  return [
    { lastModified: builtAt, path: "" },
    { lastModified: builtAt, path: "/courses" },
    { lastModified: builtAt, path: "/courses/all" },
    { path: "/about" },
    { path: "/privacy" },
    { path: "/terms" },
    ...programmes.map(({ code }) => ({
      lastModified: withRules,
      path: `/programme/${code}`,
    })),
    ...courses.map(({ id }) => ({
      lastModified: withRules,
      path: `/course/${id}`,
    })),
  ].map(({ path, ...page }) => ({ ...page, url: `${SITE_URL}${path}` }));
}
