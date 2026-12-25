import type { MetadataRoute } from "next";
import { catalogue } from "@/lib/catalogue";

// Revalidate sitemap once per day (ISR)
export const revalidate = 86_400; // 24 hours

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL || "https://litheplan.vercel.app";

  const coursePages: MetadataRoute.Sitemap = catalogue.courses.map(
    (course) => ({
      url: `${baseUrl}/course/${course.id}`,
      lastModified: new Date(catalogue.builtAt),
      changeFrequency: "monthly",
      priority: 0.8,
    })
  );

  // Saved plans are left out: nobody who saved one asked for it to be found by search engines
  return [...getStaticPages(baseUrl), ...coursePages];
}

// Helper function for static pages
function getStaticPages(baseUrl: string): MetadataRoute.Sitemap {
  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/signup`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];
}
