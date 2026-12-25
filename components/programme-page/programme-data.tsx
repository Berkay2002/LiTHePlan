import { JsonLd } from "@/components/site/json-ld";
import { listedCourses } from "@/lib/catalogue";
import { LIU, SITE_URL } from "@/lib/site";
import type { Programme } from "@/types/course";

/** The programme for search engines: the university gives it, this page only lists its courses. */
export function ProgrammeData({ programme }: { programme: Programme }) {
  const { code, name, nameSv, url: source } = programme;
  const url = `${SITE_URL}/programme/${code}`;
  const courses = listedCourses.filter(({ inProgrammes }) =>
    inProgrammes.some((place) => place.code === code)
  );
  return (
    <JsonLd
      graph={[
        {
          "@id": `${url}#programme`,
          "@type": "EducationalOccupationalProgram",
          alternateName: nameSv,
          identifier: code,
          name,
          provider: LIU,
          sameAs: source,
          url,
        },
        {
          "@type": "ItemList",
          itemListElement: courses.map(({ id }, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: `${SITE_URL}/course/${id}`,
          })),
          name: `Courses in ${name}`,
          numberOfItems: courses.length,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              item: `${SITE_URL}/courses`,
              name: "Courses",
              position: 1,
            },
            { "@type": "ListItem", item: url, name, position: 2 },
          ],
        },
      ]}
    />
  );
}
