import { createClient } from "@supabase/supabase-js";
import type { MetadataRoute } from "next";

// Revalidate sitemap once per day (ISR)
// Course data is relatively static, no need for hourly updates
export const revalidate = 86_400; // 24 hours

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL || "https://litheplan.vercel.app";

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!(supabaseUrl && supabaseAnonKey)) {
      console.warn(
        "Supabase credentials not found for sitemap generation, returning static pages only"
      );
      return getStaticPages(baseUrl);
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    // Fetch all courses for course detail pages
    const { data: courses } = await supabase
      .from("courses")
      .select("id, updated_at")
      .order("id");

    // Static pages
    const staticPages: MetadataRoute.Sitemap = getStaticPages(baseUrl);

    // Course detail pages (all 339 courses)
    const coursePages: MetadataRoute.Sitemap =
      courses?.map((course) => ({
        url: `${baseUrl}/course/${course.id}`,
        lastModified: course.updated_at
          ? new Date(course.updated_at)
          : new Date(),
        changeFrequency: "monthly",
        priority: 0.8,
      })) || [];

    // Saved plans are left out: nobody who saved one asked for it to be found by search engines
    return [...staticPages, ...coursePages];
  } catch (error) {
    console.error("Error generating sitemap:", error);

    // Fallback to static pages if database query fails
    return getStaticPages(baseUrl);
  }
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
