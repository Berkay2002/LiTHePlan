import type { MetadataRoute } from "next";
import { catalogue } from "@/lib/catalogue";
import { SITE_URL } from "@/lib/site";

/** Saved plans are left out: nobody who saved one asked for it to be found by search engines. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "",
    "/about",
    "/privacy",
    "/terms",
    ...catalogue.courses.map(({ id }) => `/course/${id}`),
  ];
  return paths.map((path) => ({
    lastModified: catalogue.builtAt,
    url: `${SITE_URL}${path}`,
  }));
}
