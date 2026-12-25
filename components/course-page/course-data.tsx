import type { CatalogueCourse } from "@/types/course";

const SITE = process.env.NEXT_PUBLIC_BASE_URL || "https://litheplan.vercel.app";

/** The course for search engines: only what the university's page says. */
export function CourseData({ course }: { course: CatalogueCourse }) {
  const url = `${SITE}/course/${course.id}`;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@id": `${url}#course`,
        "@type": "Course",
        alternateName:
          course.nameSv === course.name ? undefined : course.nameSv,
        courseCode: course.id,
        coursePrerequisites: course.prerequisites || undefined,
        description: course.content || undefined,
        educationalLevel: `${course.level} (${course.levelCode})`,
        name: course.name,
        numberOfCredits: {
          "@type": "StructuredValue",
          unitText: "högskolepoäng",
          value: course.credits,
        },
        provider: {
          "@type": "CollegeOrUniversity",
          name: "Linköping University",
          url: "https://liu.se/en",
        },
        sameAs: course.url,
        url,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", item: SITE, name: "Courses", position: 1 },
          {
            "@type": "ListItem",
            item: url,
            name: `${course.id} ${course.name}`,
            position: 2,
          },
        ],
      },
    ],
  };
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD has to be raw text, and a "<" in the university's texts is escaped
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replaceAll("<", "\\u003c"),
      }}
      type="application/ld+json"
    />
  );
}
