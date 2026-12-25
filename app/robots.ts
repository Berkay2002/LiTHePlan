import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Pages that shouldn't be found say noindex themselves. Blocking them here would hide that from search engines. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { disallow: "/api/", userAgent: "*" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
