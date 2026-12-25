import { JsonLd } from "@/components/site/json-ld";
import { getProgramme } from "@/lib/catalogue";
import { LIU, SITE_URL } from "@/lib/site";
import type { CatalogueCourse } from "@/types/course";

/** The course for search engines: only what the university's page says. */
export function CourseData({ course }: { course: CatalogueCourse }) {
  const url = `${SITE_URL}/course/${course.id}`;
  const programmes = [...new Set(course.inProgrammes.map(({ code }) => code))];
  // Most courses belong to many programmes, and none of those is the way to it.
  const only = programmes.length === 1 && getProgramme(programmes[0]);
  const trail = [
    { item: `${SITE_URL}/courses`, name: "Courses" },
    ...(only
      ? [{ item: `${SITE_URL}/programme/${only.code}`, name: only.name }]
      : []),
    { item: url, name: `${course.id} ${course.name}` },
  ];
  return (
    <JsonLd
      graph={[
        {
          "@id": `${url}#course`,
          "@type": "Course",
          alternateName:
            course.nameSv === course.name ? undefined : course.nameSv,
          courseCode: course.id,
          coursePrerequisites: course.prerequisites || undefined,
          // Google asks for one, and one course has no text of its own
          description:
            course.content ||
            `${course.name}, ${course.credits} hp, ${course.level}`,
          educationalLevel: `${course.level} (${course.levelCode})`,
          name: course.name,
          numberOfCredits: {
            "@type": "StructuredValue",
            unitText: "högskolepoäng",
            value: course.credits,
          },
          provider: LIU,
          sameAs: course.url,
          url,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: trail.map((place, index) => ({
            "@type": "ListItem",
            ...place,
            position: index + 1,
          })),
        },
      ]}
    />
  );
}
